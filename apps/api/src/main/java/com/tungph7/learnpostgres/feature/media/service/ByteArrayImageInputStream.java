package com.tungph7.learnpostgres.feature.media.service;

import java.io.IOException;
import java.util.Objects;

import javax.imageio.stream.ImageInputStreamImpl;

/**
 * {@code ImageInputStream} đọc thẳng một mảng byte, không chép và không ghi file tạm.
 *
 * <p>Khác {@code MemoryCacheImageInputStream}, nó biết độ dài của ảnh: reader WebP của
 * TwelveMonkeys dùng độ dài này để từ chối file nhỏ mà khai kích thước khổng lồ.
 */
final class ByteArrayImageInputStream extends ImageInputStreamImpl {

  private static final int BYTE_MASK = 0xFF;

  private final byte[] data;

  ByteArrayImageInputStream(byte[] data) {
    this.data = data;
  }

  @Override
  public int read() throws IOException {
    checkClosed();
    bitOffset = 0;
    if (streamPos >= data.length) {
      return -1;
    }
    return data[(int) streamPos++] & BYTE_MASK;
  }

  @Override
  public int read(byte[] buffer, int offset, int length) throws IOException {
    checkClosed();
    Objects.checkFromIndexSize(offset, length, buffer.length);
    bitOffset = 0;
    if (length == 0) {
      return 0;
    }
    if (streamPos >= data.length) {
      return -1;
    }
    int count = (int) Math.min(length, data.length - streamPos);
    System.arraycopy(data, (int) streamPos, buffer, offset, count);
    streamPos += count;
    return count;
  }

  @Override
  public long length() {
    return data.length;
  }
}
