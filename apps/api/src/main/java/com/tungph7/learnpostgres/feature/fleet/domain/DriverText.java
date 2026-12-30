package com.tungph7.learnpostgres.feature.fleet.domain;

/**
 * Chữ về một tài xế ở một ngôn ngữ, chữ thuần. Hai ô xét riêng nhau: ô {@code null} thì web hiện
 * bản tiếng Anh của ô đó.
 *
 * @param highlight câu nổi bật, một dòng, tối đa 140 ký tự
 * @param introduction lời giới thiệu, tối đa 600 ký tự, giữ chỗ xuống dòng
 */
public record DriverText(String highlight, String introduction) {}
