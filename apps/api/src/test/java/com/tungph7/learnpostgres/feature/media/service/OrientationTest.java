package com.tungph7.learnpostgres.feature.media.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.geom.Point2D;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Orientation của EXIF: đọc từ khối TIFF, và phép biến đổi về ảnh đứng thẳng. */
class OrientationTest {

  @ParameterizedTest(name = "EXIF {0} is {1}")
  @CsvSource({
    "1, NORMAL",
    "2, FLIP_HORIZONTAL",
    "3, ROTATE_180",
    "4, FLIP_VERTICAL",
    "5, TRANSPOSE",
    "6, ROTATE_90",
    "7, TRANSVERSE",
    "8, ROTATE_270"
  })
  void fromTiff_readsTheOrientationOfIfd0InEitherByteOrder(int value, Orientation expected) {
    assertThat(Orientation.fromTiff(tiff(value, ByteOrder.LITTLE_ENDIAN))).isEqualTo(expected);
    assertThat(Orientation.fromTiff(tiff(value, ByteOrder.BIG_ENDIAN))).isEqualTo(expected);
  }

  @ParameterizedTest(name = "EXIF {0}")
  @ValueSource(ints = {0, 9, 255, 65535})
  void fromTiff_valueOutsideOneToEight_isNormal(int value) {
    assertThat(Orientation.fromTiff(tiff(value, ByteOrder.LITTLE_ENDIAN)))
        .isEqualTo(Orientation.NORMAL);
  }

  @Test
  void fromTiff_withoutAnOrientationEntry_isNormal() {
    ByteBuffer tiff = ByteBuffer.allocate(26).order(ByteOrder.LITTLE_ENDIAN);
    tiff.put((byte) 'I').put((byte) 'I').putShort((short) 42).putInt(8);
    tiff.putShort((short) 1).putShort((short) 0x010F).putShort((short) 2).putInt(1).putInt(0);

    assertThat(Orientation.fromTiff(tiff.clear())).isEqualTo(Orientation.NORMAL);
  }

  @Test
  void fromTiff_orientationOfAnotherType_isNormal() {
    ByteBuffer tiff = tiff(6, ByteOrder.LITTLE_ENDIAN);
    tiff.putShort(24, (short) 4); // mục thứ hai của IFD0: LONG thay cho SHORT

    assertThat(Orientation.fromTiff(tiff)).isEqualTo(Orientation.NORMAL);
  }

  @Test
  void fromTiff_shorterThanItsHeader_isNormal() {
    assertThat(Orientation.fromTiff(ByteBuffer.wrap(new byte[] {'I', 'I', 42, 0})))
        .isEqualTo(Orientation.NORMAL);
  }

  @Test
  void fromTiff_withAnUnknownByteOrder_isNormal() {
    ByteBuffer tiff = tiff(6, ByteOrder.LITTLE_ENDIAN);
    tiff.put(0, (byte) 'X');

    assertThat(Orientation.fromTiff(tiff)).isEqualTo(Orientation.NORMAL);
  }

  @Test
  void fromTiff_withoutTheTiffMagicNumber_isNormal() {
    ByteBuffer tiff = tiff(6, ByteOrder.LITTLE_ENDIAN);
    tiff.putShort(2, (short) 43);

    assertThat(Orientation.fromTiff(tiff)).isEqualTo(Orientation.NORMAL);
  }

  @Test
  void fromTiff_ifdOffsetPastTheEnd_isNormal() {
    ByteBuffer tiff = tiff(6, ByteOrder.LITTLE_ENDIAN);
    tiff.putInt(4, 0x7FFF_FFF0);

    assertThat(Orientation.fromTiff(tiff)).isEqualTo(Orientation.NORMAL);
  }

  @Test
  void fromTiff_entryCountPastTheEnd_stopsAtTheEndAndIsNormal() {
    ByteBuffer tiff = ByteBuffer.allocate(12).order(ByteOrder.LITTLE_ENDIAN);
    tiff.put((byte) 'I').put((byte) 'I').putShort((short) 42).putInt(8).putShort((short) 500);

    assertThat(Orientation.fromTiff(tiff.clear())).isEqualTo(Orientation.NORMAL);
  }

  @ParameterizedTest(name = "{0}: top left of 40 x 20 goes to {1}, {2}")
  @CsvSource({
    "NORMAL, 0.5, 0.5",
    "FLIP_HORIZONTAL, 39.5, 0.5",
    "ROTATE_180, 39.5, 19.5",
    "FLIP_VERTICAL, 0.5, 19.5",
    "TRANSPOSE, 0.5, 0.5",
    "ROTATE_90, 19.5, 0.5",
    "TRANSVERSE, 19.5, 39.5",
    "ROTATE_270, 0.5, 39.5"
  })
  void toUpright_movesTheTopLeftPixelWhereTheOrientationSays(
      Orientation orientation, double x, double y) {
    Point2D moved = orientation.toUpright(40, 20).transform(new Point2D.Double(0.5, 0.5), null);

    assertThat(moved.getX()).isEqualTo(x);
    assertThat(moved.getY()).isEqualTo(y);
  }

  @Test
  void swapsSides_isTrueOnlyForFiveToEight() {
    assertThat(Orientation.values())
        .filteredOn(Orientation::swapsSides)
        .containsExactly(
            Orientation.TRANSPOSE,
            Orientation.ROTATE_90,
            Orientation.TRANSVERSE,
            Orientation.ROTATE_270);
  }

  private static ByteBuffer tiff(int orientation, ByteOrder order) {
    return ByteBuffer.wrap(ImageFixtures.exif(orientation, order));
  }
}
