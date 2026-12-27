"""StepReach 可插拔传输层（实现业务契约与通信管道彻底解耦）。

参考 Open-RMF Fleet Adapter 架构思想：
- 所有模块只依赖 BaseTransport（publish / subscribe）与标准消息 dataclass；
- 第一阶段单机模拟（12月7日）：直接用 InProcessBus，零网络配置、极速运行；
- 第一阶段三组联调（12月14日）：切换为 TcpJsonlBroker + TcpJsonlClient，
  基于纯 Python 标准库 TCP + JSON Lines，支持跨进程、跨电脑、跨语言（Python/C++），零额外依赖；
- 第二阶段实机上车（2027年）：只需新增一个 Ros2Transport 适配层，上层调度代码一行不改。
"""
from __future__ import annotations

from abc import ABC, abstractmethod
from collections import defaultdict
import logging
import socket
import threading
from typing import Callable, Optional

from .enums import MessageType
from .messages import StepReachMessage, parse_message
from .version import DEFAULT_TCP_HOST, DEFAULT_TCP_PORT

logger = logging.getLogger(__name__)

MessageHandler = Callable[[StepReachMessage], None]


class BaseTransport(ABC):
    """统一消息收发抽象基类。"""

    @abstractmethod
    def publish(self, message: StepReachMessage) -> None:
        """校验并发布一条标准 StepReach 消息。"""

    @abstractmethod
    def subscribe(self, msg_type: MessageType, handler: MessageHandler) -> None:
        """订阅指定 msg_type 的消息回调。"""

    @abstractmethod
    def close(self) -> None:
        """优雅释放通信资源。"""


class InProcessBus(BaseTransport):
    """进程内发布/订阅总线（用于单机模拟、MuJoCo 集成及单元测试）。"""

    def __init__(self) -> None:
        self._handlers: dict[MessageType, list[MessageHandler]] = defaultdict(list)
        self._lock = threading.RLock()
        self._closed = False

    def subscribe(self, msg_type: MessageType, handler: MessageHandler) -> None:
        with self._lock:
            if handler not in self._handlers[msg_type]:
                self._handlers[msg_type].append(handler)

    @staticmethod
    def _round_trip(message: StepReachMessage) -> StepReachMessage:
        # 默认执行完整序列化与反序列化校验，保证联调时与跨进程消息一致。
        return parse_message(message.to_dict())

    def publish(self, message: StepReachMessage) -> None:
        if self._closed:
            raise RuntimeError("InProcessBus 已关闭，无法发送消息")
        validated = self._round_trip(message)
        with self._lock:
            handlers = list(self._handlers.get(validated.msg_type, []))
        for handler in handlers:
            handler(validated)

    def close(self) -> None:
        with self._lock:
            self._closed = True
            self._handlers.clear()


class TcpJsonlBroker:
    """轻量级本地 TCP JSON-Lines 消息转发中心（零外部依赖，跨进程/跨电脑联调）。

    协议极其简单：每条消息为一行 UTF-8 JSON 字符串，以 '\\n' 结尾。
    任意客户端发来一条 JSON，Broker 广播转发给其余所有已连接客户端。
    """

    def __init__(self, host: str = DEFAULT_TCP_HOST, port: int = DEFAULT_TCP_PORT) -> None:
        self.host = host
        self.port = port
        self._server_sock: Optional[socket.socket] = None
        self._clients: list[socket.socket] = []
        self._lock = threading.Lock()
        self._running = False
        self._accept_thread: Optional[threading.Thread] = None

    @property
    def bound_port(self) -> int:
        if self._server_sock is None:
            return self.port
        return int(self._server_sock.getsockname()[1])

    def start(self) -> None:
        """启动后台监听线程（port=0 时由操作系统自动分配空闲端口）。"""
        if self._running:
            return
        sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        sock.bind((self.host, self.port))
        sock.listen(16)
        sock.settimeout(0.2)
        self._server_sock = sock
        self._running = True
        self._accept_thread = threading.Thread(target=self._accept_loop, name="stepreach-broker", daemon=True)
        self._accept_thread.start()

    def _accept_loop(self) -> None:
        assert self._server_sock is not None
        while self._running:
            try:
                client_sock, _addr = self._server_sock.accept()
            except socket.timeout:
                continue
            except OSError:
                break
            client_sock.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
            with self._lock:
                self._clients.append(client_sock)
            t = threading.Thread(target=self._client_loop, args=(client_sock,), daemon=True)
            t.start()

    def _client_loop(self, client_sock: socket.socket) -> None:
        buf = b""
        try:
            client_sock.settimeout(0.5)
            while self._running:
                try:
                    chunk = client_sock.recv(65536)
                except socket.timeout:
                    continue
                if not chunk:
                    break
                buf += chunk
                while b"\n" in buf:
                    line, buf = buf.split(b"\n", 1)
                    if line.strip():
                        self._broadcast(line + b"\n", sender=client_sock)
        except OSError:
            pass
        finally:
            self._remove_client(client_sock)

    def _broadcast(self, payload: bytes, sender: socket.socket) -> None:
        dead: list[socket.socket] = []
        with self._lock:
            targets = [c for c in self._clients if c is not sender]
        for client in targets:
            try:
                client.sendall(payload)
            except OSError:
                dead.append(client)
        for d in dead:
            self._remove_client(d)

    def _remove_client(self, client_sock: socket.socket) -> None:
        with self._lock:
            if client_sock in self._clients:
                self._clients.remove(client_sock)
        try:
            client_sock.close()
        except OSError:
            pass

    def stop(self) -> None:
        self._running = False
        if self._server_sock is not None:
            try:
                self._server_sock.close()
            except OSError:
                pass
            self._server_sock = None
        with self._lock:
            clients = list(self._clients)
            self._clients.clear()
        for c in clients:
            try:
                c.close()
            except OSError:
                pass
        if self._accept_thread is not None and self._accept_thread.is_alive():
            self._accept_thread.join(timeout=1.0)


class TcpJsonlClient(BaseTransport):
    """连接到 TcpJsonlBroker 的跨进程传输客户端（自动校验所有收发消息）。"""

    def __init__(
        self,
        host: str = DEFAULT_TCP_HOST,
        port: int = DEFAULT_TCP_PORT,
        on_error: Optional[Callable[[Exception, str], None]] = None,
    ) -> None:
        self.host = host
        self.port = port
        self._on_error = on_error
        self._handlers: dict[MessageType, list[MessageHandler]] = defaultdict(list)
        self._sock: Optional[socket.socket] = None
        self._send_lock = threading.Lock()
        self._handler_lock = threading.RLock()
        self._running = False
        self._recv_thread: Optional[threading.Thread] = None

    def connect(self, timeout_sec: float = 5.0) -> None:
        if self._running:
            return
        sock = socket.create_connection((self.host, self.port), timeout=timeout_sec)
        sock.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        sock.settimeout(0.2)
        self._sock = sock
        self._running = True
        self._recv_thread = threading.Thread(target=self._recv_loop, name="stepreach-tcp-recv", daemon=True)
        self._recv_thread.start()

    def subscribe(self, msg_type: MessageType, handler: MessageHandler) -> None:
        with self._handler_lock:
            if handler not in self._handlers[msg_type]:
                self._handlers[msg_type].append(handler)

    def publish(self, message: StepReachMessage) -> None:
        if not self._running or self._sock is None:
            raise RuntimeError("TcpJsonlClient 尚未连接，请先调用 connect()")
        line = (message.to_json() + "\n").encode("utf-8")
        with self._send_lock:
            self._sock.sendall(line)

    def _recv_loop(self) -> None:
        assert self._sock is not None
        buf = b""
        while self._running:
            try:
                chunk = self._sock.recv(65536)
            except socket.timeout:
                continue
            except OSError:
                break
            if not chunk:
                break
            buf += chunk
            while b"\n" in buf:
                raw_bytes, buf = buf.split(b"\n", 1)
                raw_str = raw_bytes.decode("utf-8", errors="replace").strip()
                if not raw_str:
                    continue
                try:
                    msg = parse_message(raw_str)
                except Exception as exc:
                    if self._on_error is not None:
                        self._on_error(exc, raw_str)
                    else:
                        logger.warning("收到非法 StepReach 消息，已忽略: %s | raw=%s", exc, raw_str[:200])
                    continue
                with self._handler_lock:
                    handlers = list(self._handlers.get(msg.msg_type, []))
                for handler in handlers:
                    handler(msg)

    def close(self) -> None:
        self._running = False
        if self._sock is not None:
            try:
                self._sock.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass
            try:
                self._sock.close()
            except OSError:
                pass
            self._sock = None
        if self._recv_thread is not None and self._recv_thread.is_alive():
            self._recv_thread.join(timeout=1.0)
