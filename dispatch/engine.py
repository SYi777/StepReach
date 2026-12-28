"""离散时间步进仿真驱动器：串联 InProcessBus + CampusSimWorld + DispatchScheduler。"""
from __future__ import annotations

import copy
from typing import Optional

from stepreach_interfaces import (
    CampusGraph, CompartmentState, FaultInfo, FaultSeverity, InProcessBus,
    MotionMode, NavProgress, NavState, NavStatus, Pose2D, PowerState, ReasonCode,
    RobotTelemetry, SafetyState, StepReachMessage, Velocity2D,
)

from .energy import EnergyModel
from .models import SimConfig
from .scenarios import SimulationScenario
from .scheduler import DispatchScheduler, SimulationRunResult
from .sim_world import CampusSimWorld


def _pose_snapshot(pose: Pose2D) -> Pose2D:
    return Pose2D(float(pose.x), float(pose.y), float(pose.yaw), pose.frame_id, pose.level)


class _SimulationBus(InProcessBus):
    """本地仿真按协议校验高频帧，直接生成独立的类型化快照，省去中间字典。

    保留协议的数值、枚举归一化。指令、外部消息及子类仍走完整序列化流程。
    """

    @staticmethod
    def _round_trip(message: StepReachMessage) -> StepReachMessage:
        if type(message) is RobotTelemetry:
            message.validate()
            v, power, safety, fault = message.velocity, message.power, message.safety, message.fault
            return RobotTelemetry(
                robot_id=message.robot_id, timestamp=float(message.timestamp), header_id=message.header_id,
                schema_version=message.schema_version, chassis_type=message.chassis_type,
                pose=_pose_snapshot(message.pose),
                velocity=Velocity2D(float(v.vx_mps), float(v.wz_radps)),
                motion_mode=MotionMode(message.motion_mode),
                power=PowerState(float(power.battery_pct), power.charging,
                                 None if power.voltage_v is None else float(power.voltage_v)),
                safety=SafetyState(safety.estop, safety.protective_stop),
                fault=FaultInfo(fault.has_fault, FaultSeverity(fault.severity), fault.fault_code,
                                fault.detail, fault.recoverable),
                compartment_state=CompartmentState(message.compartment_state),
            )
        if type(message) is NavStatus:
            message.validate()
            p = message.progress
            return NavStatus(
                robot_id=message.robot_id, timestamp=float(message.timestamp), header_id=message.header_id,
                schema_version=message.schema_version, state=NavState(message.state),
                pose=_pose_snapshot(message.pose),
                task_id=message.task_id, task_update_id=message.task_update_id, order_id=message.order_id,
                reason_code=ReasonCode(message.reason_code), message=message.message,
                progress=NavProgress(None if p.remaining_dist_m is None else float(p.remaining_dist_m),
                                     None if p.eta_sec is None else float(p.eta_sec),
                                     p.current_edge_id, list(p.planned_edge_ids)),
                blocked_edge_id=message.blocked_edge_id, last_completed_task_id=message.last_completed_task_id,
            )
        return InProcessBus._round_trip(message)


def run_simulation(
    graph: CampusGraph,
    scenario: SimulationScenario,
    config: Optional[SimConfig] = None,
    energy: Optional[EnergyModel] = None,
    *,
    record_replay: bool = True,
) -> SimulationRunResult:
    """按离散时钟运行多机调度仿真，收集订单事件与交通统计。

    批量评测可设 record_replay=False，仅省去逐车回放帧，保留总线校验与调度日志。
    """
    cfg = config or SimConfig()
    eng = energy or EnergyModel()

    # 深拷贝避免重复调用同一 scenario 对象时互相污染状态
    if len({r.robot_id for r in scenario.robots}) != len(scenario.robots):
        raise ValueError("机器人编号不能重复")
    if len({o.order_id for o in scenario.orders}) != len(scenario.orders):
        raise ValueError("订单编号不能重复")
    orders = copy.deepcopy(scenario.orders)
    robots_sched = copy.deepcopy(scenario.robots)
    robots_world = copy.deepcopy(scenario.robots)

    bus = _SimulationBus()
    world = CampusSimWorld(
        graph=graph,
        transport=bus,
        initial_robots=robots_world,
        energy=eng,
        events=scenario.events,
        conditional_faults=scenario.conditional_faults,
        depot_poi_id=cfg.depot_poi_id,
        traffic_config=cfg,
    )
    scheduler = DispatchScheduler(
        graph=graph,
        transport=bus,
        orders=orders,
        initial_robots=robots_sched,
        energy=eng,
        config=cfg,
        synchronous_telemetry=True,
        record_replay=record_replay,
    )

    world.has_onward_stop = scheduler.has_onward_stop
    sim_time = 0.0
    dt = cfg.dt_sec
    try:
        while True:
            scheduler.begin_step(sim_time)
            for robot in scheduler.robots.values():
                world.set_cargo(robot.robot_id, robot.carrying_cargo)
            world.step(sim_time, dt)
            scheduler.tick(sim_time, dt)
            if sim_time >= cfg.max_sim_time_sec or scheduler.is_finished(world.has_pending_scenario_events):
                break
            dt = min(cfg.dt_sec, cfg.max_sim_time_sec - sim_time)
            sim_time = (cfg.max_sim_time_sec if dt < cfg.dt_sec
                        else min(cfg.max_sim_time_sec, round(sim_time + dt, 9)))

        scheduler.finalize_uncompleted_orders()
        scheduler.sample_replay(force=True)
        for rid, robot in scheduler.robots.items():
            robot.total_distance_m = world.get_total_distance(rid)
    finally:
        bus.close()

    ordered_list = sorted(scheduler.all_orders.values(), key=lambda o: o.order_id)
    robot_list = sorted(scheduler.robots.values(), key=lambda r: r.robot_id)

    return SimulationRunResult(
        scenario_name=scenario.name,
        scenario_title=scenario.title,
        strategy=cfg.strategy,
        total_sim_time_sec=sim_time,
        orders=ordered_list,
        robots=robot_list,
        recovery_orders=scheduler.recovery_orders,
        timeline_logs=sorted(scheduler.timeline_logs + world.traffic_events, key=lambda entry: entry.time_sec),
        order_events=scheduler.order_events,
        robot_events=scheduler.robot_events,
        traffic_stats=world.traffic_stats,
        decisions=scheduler.decisions,
        replay_frames=scheduler.replay_frames,
        edge_closure_history=scheduler.edge_closure_history,
    )
