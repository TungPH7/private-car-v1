package com.tungph7.learnpostgres.feature.fleet.dto;

import java.util.List;

/**
 * Các loại xe của admin, theo API Contract "Loại xe của admin" của docs/specs/PCAR-154/plan.md.
 *
 * @param vehicleTypes theo {@code position} của {@code app.vehicle_types}
 */
public record AdminVehicleTypeListResponse(List<AdminVehicleType> vehicleTypes) {}
