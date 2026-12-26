package com.tungph7.learnpostgres.common.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Bật {@code @Scheduled} cho toàn app.
 *
 * <p>Chỉ bật hạ tầng. Mỗi job tự quyết có chạy hay không bằng {@code @ConditionalOnProperty} của
 * chính nó (vd {@code ImageCleanupJob}) — nhờ vậy profile test tắt được từng job mà không phải tắt
 * scheduling của cả app.
 *
 * <p>{@code ImageCleanupJob} là job duy nhất, nên scheduler giữ một thread mặc định của Spring
 * Boot. Thêm job thứ hai thì đặt {@code spring.task.scheduling.pool.size} bằng số job, để job này
 * không phải chờ job kia.
 */
@Configuration
@EnableScheduling
public class SchedulingConfig {}
