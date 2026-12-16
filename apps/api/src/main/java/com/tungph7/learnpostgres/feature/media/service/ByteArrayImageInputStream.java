package com.tungph7.learnpostgres.feature.media.service;

import java.io.IOException;
import java.util.Objects;

import javax.imageio.stream.ImageInputStreamImpl;

/**
 * {@code ImageInputStream} đọc thẳng một mảng byte, không chép và không ghi file tạm.
 *
 * <p>Khác {@code MemoryCacheImageInputStream}, nó không chép file vào cache của nó, và báo độ dài
 * thật của nội dung ở {@link #length()}. Nội dung có thể là phần đầu của một mảng rồi một mảng
 * khác, như phần của PNG tới hết dãy IDAT rồi IEND ({@link PngStructure#readerInput}): cũng không
 * chép.
 */
final class ByteArrayImageInputStream extends ImageInputStreamImpl {

  private static final int BYTE_MASK = 0xFF;
  private static final byte[] NO_TAIL = new byte[0];

  private final byte[] data;

  /** Số byte đầu của {@link #data} thuộc nội dung. */
  private final int dataLength;

  private final byte[] tail;

  /** Nội dung là cả {@code data}. */
  ByteArrayImageInputStream(byte[] data) {
    this(data, data.length, NO_TAIL);
  }

  /**
   * Nội dung là {@code length} byte đầu của {@code data}, rồi cả {@code tail}.
   *
   * @throws IndexOutOfBoundsException khi {@code length} âm hay lớn hơn {@code data}
   */
  ByteArrayImageInputStream(byte[] data, int length, byte[] tail) {
    Objects.checkFromIndexSize(0, length, data.length);
    this.data = data;
    this.dataLength = length;
    this.tail = tail;
  }

  @Override
  public int read() throws IOException {
    checkClosed();
    bitOffset = 0;
    if (streamPos >= length()) {
      return -1;
    }
    int at = (int) streamPos++;
    return (at < dataLength ? data[at] : tail[at - dataLength]) & BYTE_MASK;
  }

  @Override
  public int read(byte[] buffer, int offset, int length) throws IOException {
    checkClosed();
    Objects.checkFromIndexSize(offset, length, buffer.length);
    bitOffset = 0;
    if (length == 0) {
      return 0;
    }
    if (streamPos >= length()) {
      return -1;
    }
    int at = (int) streamPos;
    int count = (int) Math.min(length, length() - at);
    int copied = 0;
    if (at < dataLength) {
      copied = Math.min(count, dataLength - at);
      System.arraycopy(data, at, buffer, offset, copied);
    }
    if (copied < count) {
      System.arraycopy(tail, at + copied - dataLength, buffer, offset + copied, count - copied);
    }
    streamPos += count;
    return count;
  }

  @Override
  public long length() {
    return (long) dataLength + tail.length;
  }
}
