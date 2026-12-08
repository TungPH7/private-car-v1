import AxeBuilder from '@axe-core/playwright';
import { type Page } from '@playwright/test';

// a11y E2E — quét WCAG bằng axe-core trong TRÌNH DUYỆT THẬT. Bổ trợ (KHÔNG thay) `jsx-a11y` lúc lint:
// lint bắt lỗi TĨNH trong JSX; axe bắt lỗi ĐỘNG cần DOM/CSS thật (contrast, thứ tự heading, tên khả truy
// cập sau render). Đây là giá trị riêng của E2E: jsdom không tính được style/contrast.
//
// Chỉ tag WCAG 2.0/2.1 mức A & AA — bỏ 'best-practice' để tránh nhiễu khuyến nghị không bắt buộc (vd
// "mọi nội dung nên nằm trong landmark"). Đây là chuẩn tuân thủ phổ biến của enterprise.
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

/** Runs axe on the page as it is now, for the WCAG 2.0 and 2.1 rules of levels A and AA. */
export function scanWcag(page: Page) {
  return new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
}
