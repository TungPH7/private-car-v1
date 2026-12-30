package com.tungph7.learnpostgres.feature.fleet.dto;

import java.util.List;

/**
 * Các tài xế của admin, theo API Contract "Tài xế của admin" của docs/specs/PCAR-154/plan.md.
 *
 * @param drivers mọi tài xế, kể cả người đang ẩn, theo thứ tự trên web
 */
public record AdminDriverListResponse(List<AdminDriver> drivers) {}
