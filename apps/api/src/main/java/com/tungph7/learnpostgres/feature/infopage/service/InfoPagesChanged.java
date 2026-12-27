package com.tungph7.learnpostgres.feature.infopage.service;

/**
 * Nội dung của trang thông tin hay FAQ vừa đổi trong transaction đang chạy (mục "Làm mới web" của
 * plan PCAR-152). {@link InfoPageRevalidation} nhờ web làm mới tag {@code info-pages} sau khi
 * transaction commit, không khi nó rollback.
 */
public record InfoPagesChanged() {}
