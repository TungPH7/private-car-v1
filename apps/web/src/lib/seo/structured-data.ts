import {
  type BreadcrumbList,
  type ItemList,
  type Organization,
  type WebSite,
  type WithContext,
} from 'schema-dts';

import { getSiteUrl } from '~/lib/seo/site-url';

// schema-dts (types CHÍNH THỐNG của Google cho schema.org) cho autocomplete + bắt sai @type/field
// ngay lúc typecheck. `WithContext<T>` = T + `@context`. Builder THUẦN (0 IO) → test được, dùng được
// cả ở static shell (Org/WebSite) lẫn dynamic-hole (ItemList).

const CONTEXT = 'https://schema.org';

export interface OrganizationLdInput {
  /** The brand name of the configuration (AC30). */
  brandName: string;
  /** The phone channel in E.164 form, only when it has a well-formed value (AC31). */
  telephone?: string | undefined;
}

/**
 * `Organization`, site-wide (root layout), language-neutral. Its name is the brand of the configuration (AC30), and it
 * has a `telephone` only when the phone channel has a value (AC31), per the SEO section of the SPEC of PCAR-8. No
 * `logo` yet: the wordmark is text, and `/icon.svg` of the template is not the logo of the brand.
 */
export function organizationLd({
  brandName,
  telephone,
}: OrganizationLdInput): WithContext<Organization> {
  return {
    '@context': CONTEXT,
    '@type': 'Organization',
    name: brandName,
    url: getSiteUrl(),
    ...(telephone ? { telephone } : {}),
  };
}

/** `WebSite`, site-wide, named after the brand of the configuration (AC30). */
export function webSiteLd(brandName: string): WithContext<WebSite> {
  return {
    '@context': CONTEXT,
    '@type': 'WebSite',
    name: brandName,
    url: getSiteUrl(),
  };
}

/** 1 phần tử list: `name` bắt buộc; `url` tuỳ chọn (vd sản phẩm CHƯA có trang chi tiết → bỏ url). */
export type ListLdItem = { name: string; url?: string };
/** 1 nấc breadcrumb: `name` + `url` TUYỆT ĐỐI (bắt buộc). */
export type BreadcrumbLdItem = { name: string; url: string };

/**
 * `ItemList` — danh sách có thứ tự (vd danh sách sản phẩm). `name` lấy từ DATA THẬT đã fetch
 * (folder 11) → đặt ở dynamic-hole `ProductResults` (stream; bot chạy JS đọc được). `listName` đã dịch.
 * `url` bỏ qua khi chưa có trang chi tiết sản phẩm (route `[id]` hoãn — §22). `exactOptionalPropertyTypes`
 * → spread có điều kiện (folder 02).
 */
export function itemListLd(items: ListLdItem[], listName: string): WithContext<ItemList> {
  return {
    '@context': CONTEXT,
    '@type': 'ItemList',
    name: listName,
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      ...(item.url ? { url: item.url } : {}),
    })),
  };
}

/**
 * `BreadcrumbList` — đường dẫn phân cấp (Trang chủ › Sản phẩm). `item` = URL TUYỆT ĐỐI của từng nấc;
 * `name` đã dịch. Đặt ở static shell của page (không phụ thuộc data) → vào HTML prerender.
 */
export function breadcrumbLd(crumbs: BreadcrumbLdItem[]): WithContext<BreadcrumbList> {
  return {
    '@context': CONTEXT,
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: crumb.name,
      item: crumb.url,
    })),
  };
}
