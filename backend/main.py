"""FastAPI entry point for Godavari Traffic Twin (All Stages 1-8 Operational)."""

from __future__ import annotations

from datetime import datetime, timezone
import platform
import time
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field

from backend.corridor_network import get_corridor_graph
from backend.ga_optimizer import GAConfig, run_ga_diversion_optimization
from backend.osm_network import get_real_network_payload, set_manual_gammon_bridge
from backend.pdf_briefing import generate_police_briefing_pdf
from backend.progress_service import get_development_progress
from backend.sample_network import get_sample_network_payload
from backend.scenario_service import (
    delete_saved_scenario,
    list_saved_scenarios,
    run_three_way_comparison,
    save_scenario,
)
from backend.traffic_simulation import (
    IncidentConfig,
    SimulationRequestConfig,
    analyze_network_availability,
    run_uxsim_simulation,
)

APP_START_TIME = time.monotonic()

# In-memory cache of the most recent UXsim summary so Overview reflects live runs
_LATEST_SIM_STATE: dict[str, Any] = {
    "metrics": None,
    "active_incidents": 0,
    "label": "UXsim Baseline (Pending Run)",
}


app = FastAPI(
    title="Godavari Traffic Twin API",
    description="Backend API for Rajamahendravaram traffic digital twin, OSMnx road network, UXsim simulation, GA diversion optimization, and ReportLab police briefings.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class BridgeVerificationRequest(BaseModel):
    segment_id: str | None = None


class IncidentInput(BaseModel):
    id: str = "INC-1"
    target_type: str = "bridge_group"
    target_id: str = "gammon_bridge"
    incident_type: str = "full_closure"
    lanes_closed: int = 1
    allowed_direction: str = "eastbound_or_forward"
    start_min: float = 0.0
    duration_min: float | None = None
    description: str = ""


class SimulationRunInput(BaseModel):
    duration_min: int = Field(default=60, ge=20, le=180)
    day_type: str = "weekday"
    time_period: str = "evening"
    demand_scale_pct: float = Field(default=0.0, ge=-50.0, le=120.0)
    deltan: int = Field(default=5, ge=5, le=25)
    incidents: list[IncidentInput] = Field(default_factory=list)
    excluded_link_ids: list[str] = Field(default_factory=list)
    include_timeline: bool = True


class GAOptionsInput(BaseModel):
    population_size: int = Field(default=10, ge=6, le=30)
    generations: int = Field(default=8, ge=3, le=25)
    mutation_rate: float = Field(default=0.28, ge=0.05, le=0.8)
    crossover_rate: float = Field(default=0.80, ge=0.1, le=1.0)
    elite_count: int = Field(default=2, ge=1, le=6)
    k_routes: int = Field(default=3, ge=2, le=5)
    weight_travel_time: float = Field(default=1.8, ge=0.0, le=10.0)
    weight_delay: float = Field(default=1.6, ge=0.0, le=10.0)
    weight_queue: float = Field(default=1.2, ge=0.0, le=10.0)
    weight_overload: float = Field(default=1.5, ge=0.0, le=10.0)
    weight_unmet: float = Field(default=4.0, ge=0.0, le=10.0)
    weight_emergency: float = Field(default=0.8, ge=0.0, le=10.0)
    avoid_pedestrian_zones: bool = False
    protect_emergency_corridors: bool = True


class OptimizerRunInput(BaseModel):
    simulation: SimulationRunInput = Field(default_factory=SimulationRunInput)
    ga: GAOptionsInput = Field(default_factory=GAOptionsInput)


class SaveScenarioInput(BaseModel):
    id: str | None = None
    name: str
    notes: str = ""
    parameters: dict[str, Any] = Field(default_factory=dict)
    incidents: list[dict[str, Any]] = Field(default_factory=list)
    comparison: dict[str, Any] | None = None
    ga_result: dict[str, Any] | None = None


class BriefingPdfInput(BaseModel):
    scenario_name: str = "Gammon Bridge (NH-16) Closure — GA Diversion Briefing"
    parameters: dict[str, Any] = Field(default_factory=dict)
    incidents: list[dict[str, Any]] = Field(default_factory=list)
    comparison: dict[str, Any] | None = None
    ga_result: dict[str, Any] | None = None
    officer_notes: str = ""
    one_way_plan: str = ""


def _to_sim_config(inp: SimulationRunInput) -> SimulationRequestConfig:
    return SimulationRequestConfig(
        duration_min=inp.duration_min,
        day_type=inp.day_type,
        time_period=inp.time_period,
        demand_scale_pct=inp.demand_scale_pct,
        deltan=inp.deltan,
        incidents=[
            IncidentConfig(
                id=i.id,
                target_type=i.target_type,
                target_id=i.target_id,
                incident_type=i.incident_type,
                lanes_closed=i.lanes_closed,
                allowed_direction=i.allowed_direction,
                start_min=i.start_min,
                duration_min=i.duration_min,
                description=i.description,
            )
            for i in inp.incidents
        ],
        excluded_link_ids=inp.excluded_link_ids,
        include_timeline=inp.include_timeline,
    )


def _to_ga_config(inp: GAOptionsInput) -> GAConfig:
    return GAConfig(
        population_size=inp.population_size,
        generations=inp.generations,
        mutation_rate=inp.mutation_rate,
        crossover_rate=inp.crossover_rate,
        elite_count=inp.elite_count,
        k_routes=inp.k_routes,
        weight_travel_time=inp.weight_travel_time,
        weight_delay=inp.weight_delay,
        weight_queue=inp.weight_queue,
        weight_overload=inp.weight_overload,
        weight_unmet=inp.weight_unmet,
        weight_emergency=inp.weight_emergency,
        avoid_pedestrian_zones=inp.avoid_pedestrian_zones,
        protect_emergency_corridors=inp.protect_emergency_corridors,
    )


@app.get("/api/health")
def health_check() -> dict[str, Any]:
    uptime_seconds = round(time.monotonic() - APP_START_TIME, 2)
    return {
        "status": "healthy",
        "service": "Godavari Traffic Twin FastAPI Backend",
        "stage": 8,
        "python_version": platform.python_version(),
        "uptime_seconds": uptime_seconds,
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "capabilities": {
            "sample_network": True,
            "osmnx_network": True,
            "uxsim_simulation": True,
            "ga_optimizer": True,
            "pdf_briefing": True,
        },
    }


@app.get("/api/overview")
def get_overview() -> dict[str, Any]:
    network = get_real_network_payload()
    progress = get_development_progress()
    summary = network["summary"]

    # Lazily run a single clean baseline UXsim check if none has run yet in this server process
    if _LATEST_SIM_STATE["metrics"] is None:
        base_res = run_uxsim_simulation(
            SimulationRequestConfig(duration_min=60, day_type="weekday", time_period="evening", deltan=10, include_timeline=False)
        )
        _LATEST_SIM_STATE["metrics"] = base_res["metrics"]
        _LATEST_SIM_STATE["active_incidents"] = 0
        _LATEST_SIM_STATE["label"] = "UXsim Baseline (Weekday Evening Synthetic Demand)"

    m = _LATEST_SIM_STATE["metrics"]
    return {
        "stage": 8,
        "data_mode": network["data_source"],
        "is_sample_data": network["is_sample_data"],
        "gammon_bridge_verified": network.get("bridge_verification", {}).get(
            "gammon_bridge_verified", False
        ),
        "network_metrics": {
            "total_road_length_km": summary["total_length_km"],
            "mapped_bridges": summary["bridge_count"],
            "junctions": summary["junction_count"],
            "active_incidents": _LATEST_SIM_STATE["active_incidents"],
            "segment_count": summary["segment_count"],
        },
        "simulation_metrics": {
            "simulation_ready": True,
            "pending_stage": 8,
            "simulated_vehicle_count": m["total_demand_vehicles"],
            "avg_travel_time_min": m["avg_travel_time_min"],
            "congestion_level": m["congestion_level"],
            "max_queue_length_m": m["max_queue_length_m"],
            "note": _LATEST_SIM_STATE["label"],
        },
        "road_class_breakdown": network["road_class_breakdown"],
        "progress_summary": {
            "current_stage": progress["current_stage"],
            "current_stage_name": progress["current_stage_name"],
            "completed_count": len(progress["completed_stages"]),
            "total_stages": len(progress["stages"]),
        },
    }


@app.get("/api/network/real")
def get_real_network() -> dict[str, Any]:
    return get_real_network_payload()


@app.get("/api/network/sample")
def get_sample_network() -> dict[str, Any]:
    return get_sample_network_payload()


@app.post("/api/network/verify-bridge")
def verify_gammon_bridge(body: BridgeVerificationRequest) -> dict[str, Any]:
    return set_manual_gammon_bridge(body.segment_id)


@app.get("/api/corridor")
def get_corridor() -> dict[str, Any]:
    return get_corridor_graph()


@app.post("/api/incidents/analyze")
def analyze_incidents(body: SimulationRunInput) -> dict[str, Any]:
    cfg = _to_sim_config(body)
    avail = analyze_network_availability(cfg.incidents, cfg.excluded_link_ids)
    return {
        "closed_link_ids": avail["closed_link_ids"],
        "restricted_links": avail["restricted_links"],
        "disconnected_od_pairs": avail["disconnected_od_pairs"],
        "inaccessible_nodes": avail["inaccessible_nodes"],
        "is_fully_connected": avail["is_fully_connected"],
    }


@app.post("/api/simulation/run")
def run_simulation(body: SimulationRunInput) -> dict[str, Any]:
    cfg = _to_sim_config(body)
    result = run_uxsim_simulation(cfg)
    _LATEST_SIM_STATE["metrics"] = result["metrics"]
    _LATEST_SIM_STATE["active_incidents"] = len(cfg.incidents)
    _LATEST_SIM_STATE["label"] = (
        f"UXsim Simulation ({cfg.day_type.title()} {cfg.time_period.title()}, "
        f"{len(cfg.incidents)} incident(s))"
    )
    return result


@app.post("/api/optimizer/run")
def run_optimizer(body: OptimizerRunInput) -> dict[str, Any]:
    sim_cfg = _to_sim_config(body.simulation)
    if not sim_cfg.incidents:
        sim_cfg.incidents = [
            IncidentConfig(
                id="gammon_default",
                target_type="bridge_group",
                target_id="gammon_bridge",
                incident_type="full_closure",
                description="Gammon Bridge (NH-16) full closure",
            )
        ]
    ga_cfg = _to_ga_config(body.ga)
    try:
        res = run_ga_diversion_optimization(sim_cfg, ga_cfg)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    _LATEST_SIM_STATE["metrics"] = res["optimized_simulation"]["metrics"]
    _LATEST_SIM_STATE["active_incidents"] = len(sim_cfg.incidents)
    _LATEST_SIM_STATE["label"] = "UXsim + GA Optimized Diversion Plan"
    return res


@app.post("/api/scenarios/compare")
def compare_scenarios(body: OptimizerRunInput) -> dict[str, Any]:
    sim_cfg = _to_sim_config(body.simulation)
    ga_cfg = _to_ga_config(body.ga)
    try:
        return run_three_way_comparison(sim_cfg, ga_cfg)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/scenarios")
def get_saved_scenarios() -> dict[str, Any]:
    return {"scenarios": list_saved_scenarios()}


@app.post("/api/scenarios")
def create_saved_scenario(body: SaveScenarioInput) -> dict[str, Any]:
    return save_scenario(body.model_dump())


@app.delete("/api/scenarios/{scenario_id}")
def remove_saved_scenario(scenario_id: str) -> dict[str, Any]:
    deleted = delete_saved_scenario(scenario_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Scenario not found")
    return {"deleted": True, "id": scenario_id}


@app.post("/api/briefing/pdf")
def export_police_briefing_pdf(body: BriefingPdfInput) -> Response:
    pdf_bytes = generate_police_briefing_pdf(body.model_dump())
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": 'attachment; filename="godavari_police_briefing.pdf"'
        },
    )


@app.get("/api/progress")
def get_progress() -> dict[str, Any]:
    return get_development_progress()
