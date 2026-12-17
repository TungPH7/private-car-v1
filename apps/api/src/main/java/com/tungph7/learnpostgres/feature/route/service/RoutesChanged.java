package com.tungph7.learnpostgres.feature.route.service;

/**
 * Dữ liệu tuyến vừa đổi trong transaction đang chạy: tuyến, địa điểm, giá, bản dịch, thứ tự, chuyển
 * hướng slug hay tỷ giá (mục "Làm mới web: một tag routes" của plan PCAR-52). {@link
 * RouteRevalidation} nhờ web làm mới tag {@code routes} sau khi transaction commit, không khi nó
 * rollback. Mọi service ghi của các dữ liệu đó phát cùng sự kiện này.
 */
public record RoutesChanged() {}
