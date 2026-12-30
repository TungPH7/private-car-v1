package com.tungph7.learnpostgres.feature.fleet.service;

/**
 * Một loại xe hay tài xế vừa đổi trong transaction đang chạy (mục "Làm mới web" của plan PCAR-154).
 * {@link FleetRevalidation} nhờ web làm mới tag {@code fleet} sau khi transaction commit, không khi
 * nó rollback.
 */
public record FleetChanged() {}
