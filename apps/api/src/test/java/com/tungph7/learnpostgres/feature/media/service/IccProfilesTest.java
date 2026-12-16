package com.tungph7.learnpostgres.feature.media.service;

import static com.tungph7.learnpostgres.feature.media.service.IccProfiles.TagTable.MULTI_PROCESS_ELEMENTS;
import static com.tungph7.learnpostgres.feature.media.service.IccProfiles.TagTable.ORDINARY;
import static com.tungph7.learnpostgres.feature.media.service.IccProfiles.TagTable.UNREADABLE;
import static org.assertj.core.api.Assertions.assertThat;

import java.awt.color.ColorSpace;
import java.awt.color.ICC_Profile;
import java.nio.ByteBuffer;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/**
 * Bảng tag của profile ICC, đọc trước mọi lần dùng LCMS (PCAR-97; High của security vòng 3 trên PR
 * #63). Mọi profile là profile của JDK hay dựng bằng code ({@link ImageFixtures}).
 */
class IccProfilesTest {

  /** Đầu bảng tag: header 128 byte, rồi số tag (4 byte). */
  private static final int FIRST_TAG = 132;

  // ==== Profile thường ===================================================

  @ParameterizedTest(name = "JDK color space {0}")
  @ValueSource(
      ints = {
        ColorSpace.CS_sRGB,
        ColorSpace.CS_LINEAR_RGB,
        ColorSpace.CS_GRAY,
        ColorSpace.CS_PYCC,
        ColorSpace.CS_CIEXYZ
      })
  void tagTable_ofTheProfilesOfTheJdk_isOrdinary(int colorSpace) {
    byte[] profile = ICC_Profile.getInstance(colorSpace).getData();

    assertThat(IccProfiles.tagTable(profile)).isEqualTo(ORDINARY);
  }

  @Test
  void tagTable_ofDisplayP3_isOrdinary() {
    assertThat(IccProfiles.tagTable(ImageFixtures.displayP3Profile())).isEqualTo(ORDINARY);
  }

  @Test
  void tagTable_ofACmykProfile_isOrdinary() {
    assertThat(IccProfiles.tagTable(ImageFixtures.swappedCyanMagentaCmykProfile()))
        .isEqualTo(ORDINARY);
  }

  @Test
  void tagTable_withoutTags_isOrdinary() {
    byte[] profile = ImageFixtures.iccProfile("mntr", "RGB ", 0x0430_0000, Map.of());

    assertThat(IccProfiles.tagTable(profile)).isEqualTo(ORDINARY);
  }

  // ==== multiProcessElements ==============================================

  /** Profile của security vòng 3: LCMS tốn 29,7 giây với nó. */
  @Test
  void tagTable_ofTheProfileOfSecurityWith32000Elements_hasMultiProcessElements() {
    byte[] profile = ImageFixtures.multiProcessElementsProfile(32_000);

    assertThat(profile.length).isBetween(256_000, 260_000);
    assertThat(IccProfiles.tagTable(profile)).isEqualTo(MULTI_PROCESS_ELEMENTS);
  }

  /** Tag D2Bx và B2Dx bị từ chối theo chữ ký, dù kiểu của chúng là gì. */
  @ParameterizedTest(name = "{0}")
  @ValueSource(strings = {"D2B0", "D2B1", "D2B2", "D2B3", "B2D0", "B2D1", "B2D2", "B2D3"})
  void tagTable_withAFloatingPointTag_hasMultiProcessElements(String signature) {
    Map<String, byte[]> tags = displayRgbTags();
    tags.put(signature, ImageFixtures.linearCurve());

    byte[] profile = ImageFixtures.iccProfile("mntr", "RGB ", 0x0430_0000, tags);

    assertThat(IccProfiles.tagTable(profile)).isEqualTo(MULTI_PROCESS_ELEMENTS);
  }

  @Test
  void tagTable_withAnMpetTagUnderAnotherSignature_hasMultiProcessElements() {
    Map<String, byte[]> tags = displayRgbTags();
    tags.put("A2B0", ImageFixtures.multiProcessElements(4));

    byte[] profile = ImageFixtures.iccProfile("mntr", "RGB ", 0x0430_0000, tags);

    assertThat(IccProfiles.tagTable(profile)).isEqualTo(MULTI_PROCESS_ELEMENTS);
  }

  /** Kiểu đọc được dù độ dài khai của tag vắt qua cuối profile. */
  @Test
  void tagTable_withAnMpetTagWhoseSizeRunsPastTheEnd_hasMultiProcessElements() {
    Map<String, byte[]> tags = new LinkedHashMap<>();
    tags.put("A2B0", ImageFixtures.multiProcessElements(4));
    byte[] profile = ImageFixtures.iccProfile("mntr", "RGB ", 0x0430_0000, tags);
    ByteBuffer.wrap(profile).putInt(FIRST_TAG + 8, profile.length);

    assertThat(IccProfiles.tagTable(profile)).isEqualTo(MULTI_PROCESS_ELEMENTS);
  }

  // ==== Bảng tag không đọc được ===========================================

  @ParameterizedTest(name = "{0} bytes")
  @ValueSource(ints = {0, 4, 128, 131})
  void tagTable_ofAProfileShorterThanItsHeaderAndTagCount_isUnreadable(int length) {
    byte[] profile = Arrays.copyOf(ImageFixtures.linearRgbProfile(), length);

    assertThat(IccProfiles.tagTable(profile)).isEqualTo(UNREADABLE);
  }

  @ParameterizedTest(name = "tag count {0}")
  @ValueSource(strings = {"1", "0x00FFFFFF", "0xFFFFFFFF"})
  void tagTable_whoseTagCountRunsPastTheEnd_isUnreadable(String count) {
    byte[] profile = ImageFixtures.iccProfile("mntr", "RGB ", 0x0430_0000, Map.of());
    ByteBuffer.wrap(profile).putInt(128, (int) (long) Long.decode(count));

    assertThat(profile).hasSize(FIRST_TAG);
    assertThat(IccProfiles.tagTable(profile)).isEqualTo(UNREADABLE);
  }

  /** Các tag đọc được vẫn được xem, khi số tag vắt qua cuối profile. */
  @Test
  void tagTable_whoseTagCountRunsPastTheEndAfterAFloatingPointTag_hasMultiProcessElements() {
    Map<String, byte[]> tags = new LinkedHashMap<>();
    tags.put("D2B0", ImageFixtures.linearCurve());
    byte[] profile = ImageFixtures.iccProfile("mntr", "RGB ", 0x0430_0000, tags);
    ByteBuffer.wrap(profile).putInt(128, 0xFFFF_FFFF);

    assertThat(IccProfiles.tagTable(profile)).isEqualTo(MULTI_PROCESS_ELEMENTS);
  }

  /** Offset và độ dài là số 32 bit không dấu: tổng của chúng không được tràn. */
  @ParameterizedTest(name = "offset {0}, size {1}")
  @CsvSource({
    "0x7FFFFFFF, 20",
    "0xFFFFFFF0, 20",
    "160, 0x7FFFFFFF",
    "160, 0xFFFFFFFF",
    "0xFFFFFFFF, 0xFFFFFFFF"
  })
  void tagTable_withATagOutsideTheProfile_isUnreadable(String offset, String size) {
    byte[] profile = ImageFixtures.displayRgbProfile(ImageFixtures.SRGB_COLORANTS, srgbCurve());
    ByteBuffer.wrap(profile)
        .putInt(FIRST_TAG + 4, (int) (long) Long.decode(offset))
        .putInt(FIRST_TAG + 8, (int) (long) Long.decode(size));

    assertThat(IccProfiles.tagTable(profile)).isEqualTo(UNREADABLE);
  }

  /** Một tag hỏng không dừng việc đọc các tag sau nó. */
  @Test
  void tagTable_withABrokenTagBeforeAFloatingPointTag_hasMultiProcessElements() {
    Map<String, byte[]> tags = new LinkedHashMap<>();
    tags.put("wtpt", ImageFixtures.xyz(new double[] {0.9642, 1.0, 0.8249}));
    tags.put("B2D1", ImageFixtures.linearCurve());
    byte[] profile = ImageFixtures.iccProfile("mntr", "RGB ", 0x0430_0000, tags);
    ByteBuffer.wrap(profile).putInt(FIRST_TAG + 4, 0xFFFF_FFF0);

    assertThat(IccProfiles.tagTable(profile)).isEqualTo(MULTI_PROCESS_ELEMENTS);
  }

  // ==== Hàm phụ ===========================================================

  private static Map<String, byte[]> displayRgbTags() {
    Map<String, byte[]> tags = new LinkedHashMap<>();
    tags.put("wtpt", ImageFixtures.xyz(new double[] {0.9642, 1.0, 0.8249}));
    tags.put("rXYZ", ImageFixtures.xyz(ImageFixtures.SRGB_COLORANTS[0]));
    tags.put("gXYZ", ImageFixtures.xyz(ImageFixtures.SRGB_COLORANTS[1]));
    tags.put("bXYZ", ImageFixtures.xyz(ImageFixtures.SRGB_COLORANTS[2]));
    byte[] curve = ImageFixtures.linearCurve();
    tags.put("rTRC", curve);
    tags.put("gTRC", curve);
    tags.put("bTRC", curve);
    return tags;
  }

  private static byte[] srgbCurve() {
    return ImageFixtures.srgbCurve();
  }
}
