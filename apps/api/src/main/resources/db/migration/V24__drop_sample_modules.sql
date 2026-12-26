-- =====================================================================
-- V24__drop_sample_modules.sql
-- Xóa phần DB của các module mẫu của template, code của chúng đã gỡ cùng lúc (PCAR-153):
--   1) view và materialized view của dashboard (V16);
--   2) bảng, cùng index, trigger và khóa ngoại của chúng: product, category (V3–V5), customer,
--      address (V6, V7), inventory (V8, V9), coupon (V10, V11), order (V12–V14), payment (V15);
--   3) sequence số đơn (V12) và 4 hàm: check_category_no_cycle (V4), check_refund_against_payment
--      (V15), business_timezone (V16), search_normalize (V17);
--   4) quyền product:* (V20); dòng ở app.role_permissions đi theo (ON DELETE CASCADE).
--
-- Giữ lại: app.gen_uuid_v7, app.set_updated_at (V2) mà mọi bảng của ta dùng, và mọi bảng từ V20.
-- Extension btree_gist (V10) và unaccent (V17) cũng giữ: extension thuộc role đã tạo nó, và role của
-- app không phải lúc nào cũng xóa được.
--
-- Không CASCADE, không IF EXISTS: còn thứ gì của ta dựa vào các object này, hay thiếu object nào,
-- thì migration dừng và rollback cả transaction, không xóa lan.
--
-- Bản api trước V24 không khởi động lại được trên lược đồ này (ddl-auto: validate đòi các bảng
-- đã xóa): sau khi V24 chạy thì sửa bằng bản mới, không rollback về bản trước. Bản cũ đang chạy
-- lúc chuyển bản vẫn phục vụ tuyến, tour, ảnh và cài đặt; chỉ job và endpoint mẫu của nó lỗi.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. View. mv_daily_revenue đi đầu: job làm mới của bản cũ đang chạy thì câu này chờ nó xong khi
--    chưa giữ khóa nào.
-- ---------------------------------------------------------------------
DROP MATERIALIZED VIEW app.mv_daily_revenue;
DROP VIEW app.v_completed_orders;

-- ---------------------------------------------------------------------
-- 2. Bảng: một câu, vì khóa ngoại nối chúng với nhau
-- ---------------------------------------------------------------------
DROP TABLE
    app.payment_refunds,
    app.payments,
    app.order_status_history,
    app.order_items,
    app.coupon_redemptions,
    app.orders,
    app.coupons,
    app.inventory_movements,
    app.product_inventory,
    app.addresses,
    app.customers,
    app.products,
    app.categories;

-- ---------------------------------------------------------------------
-- 3. Sequence và hàm
-- ---------------------------------------------------------------------
DROP SEQUENCE app.orders_number_seq;
DROP FUNCTION app.check_refund_against_payment();
DROP FUNCTION app.check_category_no_cycle();
DROP FUNCTION app.business_timezone();
DROP FUNCTION app.search_normalize(text);

-- ---------------------------------------------------------------------
-- 4. Quyền
-- ---------------------------------------------------------------------
DELETE FROM app.permissions
WHERE code IN ('product:create', 'product:update', 'product:delete');

-- ---------------------------------------------------------------------
-- 5. Log
-- ---------------------------------------------------------------------
INSERT INTO app._app_migration_log (migration_name, notes)
VALUES (
    'V24__drop_sample_modules',
    'Dropped the sample modules of the template: 13 tables (products, categories, customers, ' ||
    'addresses, product_inventory, inventory_movements, coupons, coupon_redemptions, orders, ' ||
    'order_items, order_status_history, payments, payment_refunds), v_completed_orders, ' ||
    'mv_daily_revenue, orders_number_seq, 4 functions and the permissions product:*.'
);
