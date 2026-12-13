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
}
