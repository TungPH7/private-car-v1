package com.tungph7.learnpostgres.feature.media.service;

/**
 * Đọc bảng tag của một profile ICC nhúng trong ảnh, trước mọi lần dùng LCMS (PCAR-97; High của
 * security vòng 3 trên PR #63).
 *
 * <p>Khi dựng transform từ một profile, LCMS đọc tag {@code D2Bx} hay {@code B2Dx} trước {@code
 * A2Bx} và matrix/TRC. Một tag kiểu multiProcessElements ({@code mpet}) với hàng chục nghìn phần tử
 * giữ một lõi CPU từ nhiều chục giây tới nhiều phút, trong code native mà hạn giờ giải mã không
 * dừng được: profile 8 KB với 32.000 phần tử tốn 29,7 giây. Profile của ảnh chụp và màn hình rất
 * hiếm khi có các tag này, nên profile có chúng không được dùng.
 *
 * <p>Profile ICC: header 128 byte, số tag (4 byte), rồi mỗi tag 12 byte: chữ ký, offset và độ dài
 * của dữ liệu tag, tính từ đầu profile, mỗi số 32 bit không dấu. 4 byte đầu của dữ liệu tag là kiểu
 * của nó. Mỗi số được kiểm với phần còn lại của profile trước khi đọc.
 */
final class IccProfiles {

  /** Bảng tag của một profile. */
  enum TagTable {
    /** Đọc được mọi tag, và không tag nào là {@code D2Bx}, {@code B2Dx} hay kiểu {@code mpet}. */
    ORDINARY,
    /** Có một tag {@code D2B0}–{@code D2B3}, {@code B2D0}–{@code B2D3}, hay kiểu {@code mpet}. */
    MULTI_PROCESS_ELEMENTS,
    /**
     * Không có tag nào như trên trong phần đọc được, nhưng bảng tag hay một tag vắt qua cuối
     * profile.
     */
    UNREADABLE
  }

  private static final int HEADER_BYTES = 128;
  private static final int FIRST_TAG = HEADER_BYTES + Integer.BYTES;
  private static final int TAG_ENTRY_BYTES = 12;
  private static final int OFFSET_FIELD = 4;
  private static final int SIZE_FIELD = 8;
  private static final long UINT32_MASK = 0xFFFF_FFFFL;
  private static final int BYTE_MASK = 0xFF;

  /** {@code D2B}, 3 byte đầu của các tag {@code D2B0} tới {@code D2B3}. */
  private static final int DEVICE_TO_PCS_FLOAT = 0x44_3242;

  /** {@code B2D}, 3 byte đầu của các tag {@code B2D0} tới {@code B2D3}. */
  private static final int PCS_TO_DEVICE_FLOAT = 0x42_3244;

  private static final int LAST_INTENT = 3;
  private static final int MULTI_PROCESS_ELEMENTS_TYPE = 0x6D70_6574; // "mpet"

  private IccProfiles() {}

  /**
   * Đọc mọi tag đọc được, kể cả khi một tag trước đó hỏng hay số tag vắt qua cuối profile, nên một
   * tag hỏng không giấu được tag {@code D2B0} sau nó. Kiểu của một tag được xem khi 4 byte đầu của
   * nó nằm trong profile, dù độ dài khai của nó vắt qua cuối profile.
   */
  static TagTable tagTable(byte[] profile) {
    if (profile.length < FIRST_TAG) {
      return TagTable.UNREADABLE;
    }
    long count = uint32(profile, HEADER_BYTES);
    long fitting = (profile.length - FIRST_TAG) / TAG_ENTRY_BYTES;
    boolean readable = count <= fitting;
    for (long i = 0; i < Math.min(count, fitting); i++) {
      int at = (int) (FIRST_TAG + i * TAG_ENTRY_BYTES);
      long offset = uint32(profile, at + OFFSET_FIELD);
      long size = uint32(profile, at + SIZE_FIELD);
      if (isFloatingPointTransform(int32(profile, at))
          || (offset + Integer.BYTES <= profile.length
              && int32(profile, (int) offset) == MULTI_PROCESS_ELEMENTS_TYPE)) {
        return TagTable.MULTI_PROCESS_ELEMENTS;
      }
      if (offset + size > profile.length) {
        readable = false;
      }
    }
    return readable ? TagTable.ORDINARY : TagTable.UNREADABLE;
  }

  /** 3 byte đầu là {@code D2B} hay {@code B2D}, và byte cuối từ {@code 0} tới {@code 3}. */
  private static boolean isFloatingPointTransform(int signature) {
    int prefix = signature >>> Byte.SIZE;
    int intent = (signature & BYTE_MASK) - '0';
    return (prefix == DEVICE_TO_PCS_FLOAT || prefix == PCS_TO_DEVICE_FLOAT)
        && intent >= 0
        && intent <= LAST_INTENT;
  }

  private static long uint32(byte[] bytes, int at) {
    return int32(bytes, at) & UINT32_MASK;
  }

  private static int int32(byte[] bytes, int at) {
    int value = 0;
    for (int i = 0; i < Integer.BYTES; i++) {
      value = (value << Byte.SIZE) | (bytes[at + i] & BYTE_MASK);
    }
    return value;
  }
}
