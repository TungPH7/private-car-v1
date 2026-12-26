package com.tungph7.learnpostgres.feature.auth.domain;

/**
 * Một quyền ({@code app.permissions}, V20).
 *
 * @param code tên authority, như {@code route:manage}: claim {@code scope} của access token và
 *     {@code hasAuthority} của {@code SecurityConfig}
 * @param module nhóm quyền, như {@code route}: client ẩn cả một khu khi không có quyền nào của nó
 * @param httpMethod method của endpoint mà quyền mở
 * @param path mẫu path của endpoint đó, như {@code /api/v1/admin/routes}
 */
public record Permission(String code, String module, String httpMethod, String path) {}
