package com.tungph7.learnpostgres.feature.media.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;

import org.junit.jupiter.api.Test;

/** Luồng ImageIO đọc thẳng một mảng byte. */
class ByteArrayImageInputStreamTest {

  @Test
  void length_isTheLengthOfTheArray() {
    assertThat(new ByteArrayImageInputStream(new byte[] {1, 2, 3}).length()).isEqualTo(3);
  }

  @Test
  void read_returnsEachByteUnsignedThenMinusOneAtTheEnd() throws IOException {
    ByteArrayImageInputStream stream = new ByteArrayImageInputStream(new byte[] {(byte) 0xFF, 7});

    assertThat(stream.read()).isEqualTo(0xFF);
    assertThat(stream.read()).isEqualTo(7);
    assertThat(stream.read()).isEqualTo(-1);
  }

  @Test
  void readIntoABuffer_copiesWhatIsLeftThenMinusOneAtTheEnd() throws IOException {
    ByteArrayImageInputStream stream = new ByteArrayImageInputStream(new byte[] {1, 2, 3});
    byte[] buffer = new byte[5];

    assertThat(stream.read(buffer, 1, 4)).isEqualTo(3);
    assertThat(buffer).containsExactly(0, 1, 2, 3, 0);
    assertThat(stream.read(buffer, 0, 2)).isEqualTo(-1);
    assertThat(stream.read(buffer, 0, 0)).isZero();
  }

  @Test
  void seek_thenRead_readsFromThatPosition() throws IOException {
    ByteArrayImageInputStream stream = new ByteArrayImageInputStream(new byte[] {1, 2, 3, 4});

    stream.seek(2);

    assertThat(stream.readUnsignedByte()).isEqualTo(3);
  }

  @Test
  void readIntoABuffer_withARangeOutsideTheBuffer_throws() {
    ByteArrayImageInputStream stream = new ByteArrayImageInputStream(new byte[] {1});

    assertThatThrownBy(() -> stream.read(new byte[2], 1, 2))
        .isInstanceOf(IndexOutOfBoundsException.class);
  }

  @Test
  void read_afterClose_throws() throws IOException {
    ByteArrayImageInputStream stream = new ByteArrayImageInputStream(new byte[] {1});
    stream.close();

    assertThatThrownBy(stream::read).isInstanceOf(IOException.class);
  }

  // ==== Phần đầu của một mảng, rồi một mảng khác (reader PNG, PCAR-97) ====================

  @Test
  void length_ofTheStartOfAnArrayThenATail_isTheirSum() {
    ByteArrayImageInputStream stream =
        new ByteArrayImageInputStream(new byte[] {1, 2, 3, 4}, 2, new byte[] {9});

    assertThat(stream.length()).isEqualTo(3);
  }

  @Test
  void read_ofTheStartOfAnArrayThenATail_returnsBothThenMinusOne() throws IOException {
    ByteArrayImageInputStream stream =
        new ByteArrayImageInputStream(new byte[] {1, 2, 3}, 2, new byte[] {(byte) 0xFF});

    assertThat(stream.read()).isEqualTo(1);
    assertThat(stream.read()).isEqualTo(2);
    assertThat(stream.read()).isEqualTo(0xFF);
    assertThat(stream.read()).isEqualTo(-1);
  }

  @Test
  void readIntoABuffer_acrossTheStartAndTheTail_copiesBothThenMinusOne() throws IOException {
    ByteArrayImageInputStream stream =
        new ByteArrayImageInputStream(new byte[] {1, 2, 3, 4}, 3, new byte[] {8, 9});
    byte[] buffer = new byte[6];
    stream.seek(1);

    assertThat(stream.read(buffer, 1, 5)).isEqualTo(4);
    assertThat(buffer).containsExactly(0, 2, 3, 8, 9, 0);
    assertThat(stream.read(buffer, 0, 1)).isEqualTo(-1);
  }

  @Test
  void readIntoABuffer_withinTheStart_readsNothingOfTheTail() throws IOException {
    ByteArrayImageInputStream stream =
        new ByteArrayImageInputStream(new byte[] {1, 2, 3, 4}, 3, new byte[] {9});
    byte[] buffer = new byte[3];

    assertThat(stream.read(buffer, 0, 3)).isEqualTo(3);
    assertThat(buffer).containsExactly(1, 2, 3);
  }

  @Test
  void readIntoABuffer_withinTheTail_readsFromTheTail() throws IOException {
    ByteArrayImageInputStream stream =
        new ByteArrayImageInputStream(new byte[] {1, 2, 3, 4}, 2, new byte[] {8, 9});
    byte[] buffer = new byte[2];
    stream.seek(3);

    assertThat(stream.read(buffer, 0, 2)).isEqualTo(1);
    assertThat(buffer).containsExactly(9, 0);
  }

  @Test
  void new_withAStartLongerThanTheArray_throws() {
    assertThatThrownBy(() -> new ByteArrayImageInputStream(new byte[] {1}, 2, new byte[0]))
        .isInstanceOf(IndexOutOfBoundsException.class);
  }
}
