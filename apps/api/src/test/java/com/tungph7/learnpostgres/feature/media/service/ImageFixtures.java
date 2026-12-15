package com.tungph7.learnpostgres.feature.media.service;

import java.awt.Transparency;
import java.awt.color.ColorSpace;
import java.awt.color.ICC_Profile;
import java.awt.image.BufferedImage;
import java.awt.image.ComponentColorModel;
import java.awt.image.DataBuffer;
import java.awt.image.WritableRaster;
import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.TreeSet;
import java.util.function.IntBinaryOperator;
import java.util.function.IntUnaryOperator;
import java.util.zip.CRC32;
import java.util.zip.Deflater;
import java.util.zip.DeflaterOutputStream;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.MemoryCacheImageOutputStream;

/**
 * Ảnh mẫu tự tạo cho test của {@link ImageNormalizer}: không ảnh nào của ai.
 *
 * <p>JPEG và PNG viết bằng ImageIO, rồi chèn thêm segment hay chunk (EXIF có GPS, XMP, ICC) bằng
 * tay. WebP viết bằng tay theo RFC 9649, vì ImageIO không có writer WebP: bitstream lossless (VP8L)
 * với các prefix code "simple", mỗi kênh màu một hay hai giá trị.
 */
final class ImageFixtures {

  static final int WHITE = 0xFFFFFF;
  static final int RED = 0xFF0000;
  static final int BLUE = 0x0000FF;
  static final int BLACK = 0x000000;

  /** Chữ có trong EXIF, GPS và XMP của ảnh mẫu, để test thấy chúng còn hay mất ở ảnh ra. */
  static final String CAMERA_MAKE = "TEST-CAMERA";

  static final String XMP_MARKER = "TEST-XMP-MARKER";
  static final String COMMENT = "TEST-COMMENT";

  /**
   * Byte 0 thêm sau bitstream VP8L: reader của TwelveMonkeys đọc trước 8 byte một lần, nên một
   * bitstream rất ngắn ở cuối file làm nó gặp EOF. Decoder bỏ qua phần thừa của chunk.
   */
  private static final int READER_LOOKAHEAD = 8;

  private ImageFixtures() {}

  // ==== Ảnh mẫu ======================================================

  /** Ảnh RGB {@code width} x {@code height}, màu mỗi điểm theo {@code rgbAt(x, y)}. */
  static BufferedImage rgb(int width, int height, IntBinaryOperator rgbAt) {
    BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
    for (int y = 0; y < height; y++) {
      for (int x = 0; x < width; x++) {
        image.setRGB(x, y, rgbAt.applyAsInt(x, y));
      }
    }
    return image;
  }

  /** Ảnh ARGB, màu và độ trong mỗi điểm theo {@code argbAt(x, y)}. */
  static BufferedImage argb(int width, int height, IntBinaryOperator argbAt) {
    BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB);
    for (int y = 0; y < height; y++) {
      for (int x = 0; x < width; x++) {
        image.setRGB(x, y, argbAt.applyAsInt(x, y));
      }
    }
    return image;
  }

  /**
   * Nền trắng, ô đỏ 16 x 16 ở góc trên trái và ô xanh 16 x 16 ở góc trên phải: đủ để biết ảnh đã
   * xoay hay lật thế nào.
   */
  static int cornerMarkers(int x, int y, int width) {
    if (y < 16 && x < 16) {
      return RED;
    }
    if (y < 16 && x >= width - 16) {
      return BLUE;
    }
    return WHITE;
  }

  static byte[] jpeg(BufferedImage image) {
    return write(image, "jpeg");
  }

  static byte[] png(BufferedImage image) {
    return write(image, "png");
  }

  private static byte[] write(BufferedImage image, String format) {
    ImageWriter writer = ImageIO.getImageWritersByFormatName(format).next();
    ByteArrayOutputStream out = new ByteArrayOutputStream();
    try (MemoryCacheImageOutputStream stream = new MemoryCacheImageOutputStream(out)) {
      writer.setOutput(stream);
      ImageWriteParam param = writer.getDefaultWriteParam();
      if (param.canWriteCompressed() && "jpeg".equals(format)) {
        param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
        param.setCompressionQuality(0.95f);
      }
      writer.write(null, new IIOImage(image, null, null), param);
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    } finally {
      writer.dispose();
    }
    return out.toByteArray();
  }

  // ==== CMYK ==========================================================

  /**
   * JPEG CMYK như của Photoshop (Adobe APP14, giá trị đảo), không ICC: TwelveMonkeys đọc nó với
   * profile "Generic CMYK". Mỗi điểm là C, M, Y, K từ 0 tới 255 theo {@code cmykAt(x, y)}, viết
   * thành {@code 0xCCMMYYKK}.
   */
  static byte[] cmykJpeg(int width, int height, IntBinaryOperator cmykAt) {
    ComponentColorModel model =
        new ComponentColorModel(
            new NaiveCmyk(), false, false, Transparency.OPAQUE, DataBuffer.TYPE_BYTE);
    WritableRaster raster = model.createCompatibleWritableRaster(width, height);
    for (int y = 0; y < height; y++) {
      for (int x = 0; x < width; x++) {
        int cmyk = cmykAt.applyAsInt(x, y);
        raster.setPixel(
            x, y, new int[] {cmyk >>> 24, (cmyk >> 16) & 0xFF, (cmyk >> 8) & 0xFF, cmyk & 0xFF});
      }
    }
    return jpeg(new BufferedImage(model, raster, false, null));
  }

  /** Không gian CMYK đơn giản, chỉ để writer của TwelveMonkeys nhận ra ảnh là CMYK. */
  private static final class NaiveCmyk extends ColorSpace {
    NaiveCmyk() {
      super(TYPE_CMYK, 4);
    }

    @Override
    public float[] toRGB(float[] cmyk) {
      float k = 1 - cmyk[3];
      return new float[] {(1 - cmyk[0]) * k, (1 - cmyk[1]) * k, (1 - cmyk[2]) * k};
    }

    @Override
    public float[] fromRGB(float[] rgb) {
      float k = 1 - Math.max(rgb[0], Math.max(rgb[1], rgb[2]));
      float rest = k < 1 ? 1 - k : 1;
      return new float[] {
        (1 - rgb[0] - k) / rest, (1 - rgb[1] - k) / rest, (1 - rgb[2] - k) / rest, k
      };
    }

    @Override
    public float[] toCIEXYZ(float[] cmyk) {
      return ColorSpace.getInstance(CS_sRGB).toCIEXYZ(toRGB(cmyk));
    }

    @Override
    public float[] fromCIEXYZ(float[] xyz) {
      return fromRGB(ColorSpace.getInstance(CS_sRGB).fromCIEXYZ(xyz));
    }
  }

  // ==== Metadata ======================================================

  /**
   * Khối TIFF của EXIF: IFD0 có Make và Orientation, trỏ tới một IFD GPS có vĩ độ. Theo thứ tự byte
   * {@code order}: II hay MM.
   */
  static byte[] exif(int orientation, ByteOrder order) {
    ByteBuffer tiff = ByteBuffer.allocate(116).order(order);
    tiff.put(order == ByteOrder.LITTLE_ENDIAN ? (byte) 'I' : (byte) 'M');
    tiff.put(order == ByteOrder.LITTLE_ENDIAN ? (byte) 'I' : (byte) 'M');
    tiff.putShort((short) 42).putInt(8);
    // IFD0 ở 8: 3 mục, rồi offset của IFD kế tiếp (0).
    tiff.putShort((short) 3);
    entry(tiff, 0x010F, 2, 12, 50); // Make, ASCII, ở 50
    tiff.putShort((short) 0x0112).putShort((short) 3).putInt(1);
    tiff.putShort((short) orientation).putShort((short) 0); // Orientation, SHORT
    entry(tiff, 0x8825, 4, 1, 62); // GPSInfo, LONG: IFD GPS ở 62
    tiff.putInt(0);
    tiff.put((CAMERA_MAKE + "\0").getBytes(StandardCharsets.US_ASCII));
    // IFD GPS ở 62: GPSLatitudeRef "N", GPSLatitude 3 RATIONAL ở 92.
    tiff.putShort((short) 2);
    tiff.putShort((short) 0x0001).putShort((short) 2).putInt(2).put(new byte[] {'N', 0, 0, 0});
    entry(tiff, 0x0002, 5, 3, 92);
    tiff.putInt(0);
    tiff.putInt(16).putInt(1).putInt(3).putInt(1).putInt(12).putInt(1);
    return tiff.array();
  }

  private static void entry(ByteBuffer tiff, int tag, int type, int count, int offset) {
    tiff.putShort((short) tag).putShort((short) type).putInt(count).putInt(offset);
  }

  static byte[] xmp() {
    return ("<x:xmpmeta xmlns:x=\"adobe:ns:meta/\"><rdf:RDF"
            + " xmlns:rdf=\"http://www.w3.org/1999/02/22-rdf-syntax-ns#\"><rdf:Description"
            + " xmlns:dc=\"http://purl.org/dc/elements/1.1/\" dc:creator=\""
            + XMP_MARKER
            + "\"/></rdf:RDF></x:xmpmeta>")
        .getBytes(StandardCharsets.UTF_8);
  }

  /** Profile của không gian RGB tuyến tính của JDK: 128 ở đó là khoảng 188 ở sRGB. */
  static byte[] linearRgbProfile() {
    return ICC_Profile.getInstance(ColorSpace.CS_LINEAR_RGB).getData();
  }

  // ==== JPEG: segment ===================================================

  /** EXIF, XMP và một COM, chèn sau SOI và APP0 của {@code jpeg}. */
  static byte[] withJpegMetadata(byte[] jpeg, int orientation) {
    byte[] result = withJpegSegment(jpeg, 0xFE, COMMENT.getBytes(StandardCharsets.US_ASCII));
    result = withJpegSegment(result, 0xE1, concat(ascii("http://ns.adobe.com/xap/1.0/\0"), xmp()));
    return withJpegExif(result, orientation);
  }

  static byte[] withJpegExif(byte[] jpeg, int orientation) {
    return withJpegSegment(
        jpeg, 0xE1, concat(ascii("Exif\0\0"), exif(orientation, ByteOrder.BIG_ENDIAN)));
  }

  static byte[] withJpegIcc(byte[] jpeg, byte[] profile) {
    return withJpegSegment(jpeg, 0xE2, concat(ascii("ICC_PROFILE\0"), new byte[] {1, 1}, profile));
  }

  /** Chèn segment {@code FF marker} sau SOI, và sau APP0 (JFIF) khi có. */
  static byte[] withJpegSegment(byte[] jpeg, int marker, byte[] payload) {
    int at = 2;
    if ((jpeg[2] & 0xFF) == 0xFF && (jpeg[3] & 0xFF) == 0xE0) {
      at = 4 + (((jpeg[4] & 0xFF) << 8) | (jpeg[5] & 0xFF));
    }
    int length = payload.length + 2;
    byte[] segment =
        concat(
            new byte[] {(byte) 0xFF, (byte) marker, (byte) (length >> 8), (byte) length}, payload);
    return concat(
        Arrays.copyOfRange(jpeg, 0, at), segment, Arrays.copyOfRange(jpeg, at, jpeg.length));
  }

  /**
   * SOI, SOF0 của một ảnh {@code width} x {@code height} 3 thành phần, rồi EOI: không có điểm ảnh.
   */
  static byte[] jpegHeaderOnly(int width, int height) {
    return new byte[] {
      (byte) 0xFF,
      (byte) 0xD8,
      (byte) 0xFF,
      (byte) 0xC0,
      0,
      17,
      8,
      (byte) (height >> 8),
      (byte) height,
      (byte) (width >> 8),
      (byte) width,
      3,
      1,
      0x22,
      0,
      2,
      0x11,
      1,
      3,
      0x11,
      1,
      (byte) 0xFF,
      (byte) 0xD9
    };
  }

  // ==== JPEG: cấu trúc ===================================================

  static final byte[] JPEG_SOI = {(byte) 0xFF, (byte) 0xD8};
  static final byte[] JPEG_EOI = {(byte) 0xFF, (byte) 0xD9};

  /** SOI rồi {@code parts}: segment, dữ liệu của scan, EOI, như test cần. */
  static byte[] jpegOf(byte[]... parts) {
    return concat(JPEG_SOI, concat(parts));
  }

  /** Segment {@code FF marker}, độ dài, {@code payload}. */
  static byte[] jpegSegment(int marker, byte[] payload) {
    int length = payload.length + 2;
    return concat(
        new byte[] {(byte) 0xFF, (byte) marker, (byte) (length >> 8), (byte) length}, payload);
  }

  /**
   * Frame header {@code SOFn} 8 bit của một ảnh {@code width} x {@code height}: mỗi phần tử của
   * {@code samplings} là một thành phần, {@code 0xHV} như {@code 0x22} cho Y của 4:2:0.
   */
  static byte[] jpegSof(int marker, int width, int height, int... samplings) {
    ByteBuffer frame = ByteBuffer.allocate(6 + 3 * samplings.length);
    frame.put((byte) 8).putShort((short) height).putShort((short) width);
    frame.put((byte) samplings.length);
    for (int i = 0; i < samplings.length; i++) {
      frame.put((byte) (i + 1)).put((byte) samplings[i]).put((byte) 0);
    }
    return jpegSegment(marker, frame.array());
  }

  /** Scan header {@code SOS} của các thành phần 1 tới {@code components}, rồi 2 byte dữ liệu. */
  static byte[] jpegScan(int components) {
    ByteBuffer scan = ByteBuffer.allocate(4 + 2 * components);
    scan.put((byte) components);
    for (int i = 1; i <= components; i++) {
      scan.put((byte) i).put((byte) 0);
    }
    scan.put((byte) 0).put((byte) 63).put((byte) 0);
    return concat(jpegSegment(0xDA, scan.array()), new byte[] {0x12, 0x34});
  }

  /**
   * Như hai file của security ở vòng 2 trên PR #63: SOI, {@code count} segment rỗng {@code FF
   * marker 00 02}, rồi các segment và scan của một JPEG xám 8 x 8 do ImageIO viết.
   */
  static byte[] jpegAfterEmptySegments(int marker, int count) {
    byte[] empty = {(byte) 0xFF, (byte) marker, 0, 2};
    byte[] gray = jpeg(new BufferedImage(8, 8, BufferedImage.TYPE_BYTE_GRAY));
    ByteArrayOutputStream out = new ByteArrayOutputStream(count * empty.length + gray.length);
    out.writeBytes(JPEG_SOI);
    for (int i = 0; i < count; i++) {
      out.writeBytes(empty);
    }
    out.write(gray, JPEG_SOI.length, gray.length - JPEG_SOI.length);
    return out.toByteArray();
  }

  /** {@code count} scan của một thành phần, nối nhau. */
  static byte[] jpegScans(int count) {
    byte[][] scans = new byte[count][];
    Arrays.fill(scans, jpegScan(1));
    return concat(scans);
  }

  /**
   * JPEG progressive (SOF2) giải mã được, mọi hệ số bằng 0 nên ảnh đều một màu xám. Một scan DC cho
   * mọi thành phần, rồi {@code acScans} lượt, mỗi lượt một scan AC cho mỗi thành phần, chỉ có
   * EOBRUN. Mọi thành phần lấy mẫu 1 x 1: 1 thành phần là ảnh xám, 3 là YCbCr 4:4:4, 4 là CMYK với
   * APP14 của Adobe.
   */
  static byte[] progressiveJpeg(int width, int height, int components, int acScans) {
    ByteArrayOutputStream out = new ByteArrayOutputStream();
    out.writeBytes(JPEG_SOI);
    if (components == 4) {
      out.writeBytes(jpegSegment(0xEE, concat(ascii("Adobe"), new byte[] {0, 100, 0, 0, 0, 0, 0})));
    }
    byte[] quantization = new byte[65];
    Arrays.fill(quantization, 1, quantization.length, (byte) 1);
    out.writeBytes(jpegSegment(0xDB, quantization));
    int[] samplings = new int[components];
    Arrays.fill(samplings, 0x11);
    out.writeBytes(jpegSof(0xC2, width, height, samplings));
    // DC 0: một mã, "0", cho hiệu số loại 0. AC 0: EOB0 tới EOB14, mã 4 bit là r.
    byte[] dc = new byte[18];
    dc[1] = 1;
    out.writeBytes(jpegSegment(0xC4, dc));
    byte[] ac = new byte[32];
    ac[0] = 0x10;
    ac[4] = 15;
    for (int r = 0; r < 15; r++) {
      ac[17 + r] = (byte) (r << 4);
    }
    out.writeBytes(jpegSegment(0xC4, ac));

    long blocks = (long) ((width + 7) / 8) * ((height + 7) / 8);
    out.writeBytes(progressiveScanHeader(components, 0, 0, 0));
    JpegBits dcBits = new JpegBits();
    for (long i = 0; i < blocks * components; i++) {
      dcBits.write(0, 1);
    }
    out.writeBytes(dcBits.toByteArray());
    for (int pass = 0; pass < acScans; pass++) {
      for (int component = 1; component <= components; component++) {
        out.writeBytes(progressiveScanHeader(1, component, 1, 63));
        out.writeBytes(endOfBandRuns(blocks));
      }
    }
    out.writeBytes(JPEG_EOI);
    return out.toByteArray();
  }

  /** SOS của {@code count} thành phần từ 1, hay của thành phần {@code only} khi nó khác 0. */
  private static byte[] progressiveScanHeader(int count, int only, int start, int end) {
    ByteBuffer scan = ByteBuffer.allocate(4 + 2 * count);
    scan.put((byte) count);
    for (int i = 1; i <= count; i++) {
      scan.put((byte) (only != 0 ? only : i)).put((byte) 0);
    }
    scan.put((byte) start).put((byte) end).put((byte) 0);
    return jpegSegment(0xDA, scan.array());
  }

  /** Các EOBRUN phủ {@code blocks} block: mỗi ký hiệu EOBr phủ 2^r cộng r bit theo sau. */
  private static byte[] endOfBandRuns(long blocks) {
    JpegBits bits = new JpegBits();
    long left = blocks;
    while (left > 0) {
      int run = (int) Math.min(left, 0x7FFF);
      int r = 31 - Integer.numberOfLeadingZeros(run);
      bits.write(r, 4);
      bits.write(run - (1 << r), r);
      left -= run;
    }
    return bits.toByteArray();
  }

  /** Ghi bit của JPEG: bit cao trước, byte {@code FF} thêm {@code 00}, đệm bằng bit 1. */
  private static final class JpegBits {
    private final ByteArrayOutputStream out = new ByteArrayOutputStream();
    private int current;
    private int used;

    void write(int value, int count) {
      for (int i = count - 1; i >= 0; i--) {
        current = (current << 1) | ((value >>> i) & 1);
        used++;
        if (used == 8) {
          flush();
        }
      }
    }

    private void flush() {
      out.write(current);
      if (current == 0xFF) {
        out.write(0);
      }
      current = 0;
      used = 0;
    }

    byte[] toByteArray() {
      while (used > 0) {
        write(1, 1);
      }
      return out.toByteArray();
    }
  }

  // ==== PNG: chunk ======================================================

  /** eXIf, iTXt XMP và tEXt, chèn sau IHDR của {@code png}. */
  static byte[] withPngMetadata(byte[] png, int orientation) {
    byte[] result = withPngChunk(png, "tEXt", ascii("Comment\0" + COMMENT));
    result = withPngChunk(result, "iTXt", concat(ascii("XML:com.adobe.xmp\0\0\0\0\0"), xmp()));
    return withPngExif(result, orientation);
  }

  static byte[] withPngExif(byte[] png, int orientation) {
    return withPngChunk(png, "eXIf", exif(orientation, ByteOrder.LITTLE_ENDIAN));
  }

  static byte[] withPngIcc(byte[] png, byte[] profile) {
    return withPngChunk(png, "iCCP", concat(ascii("test\0\0"), deflate(profile)));
  }

  /** Chèn chunk {@code type} ngay sau IHDR. */
  static byte[] withPngChunk(byte[] png, String type, byte[] data) {
    int afterHeader = 8 + 4 + 4 + 13 + 4;
    return concat(
        Arrays.copyOfRange(png, 0, afterHeader),
        pngChunk(type, data),
        Arrays.copyOfRange(png, afterHeader, png.length));
  }

  /** Signature, IHDR của một ảnh RGB 8 bit {@code width} x {@code height}, rồi IEND. */
  static byte[] pngHeaderOnly(int width, int height) {
    return concat(pngSignature(), pngHeader(width, height), pngChunk("IEND", new byte[0]));
  }

  /**
   * PNG RGB 8 bit viết theo từng dòng, không cần ảnh trong bộ nhớ: dòng {@code y} có mọi điểm màu
   * {@code rowColor(y)}.
   */
  static byte[] pngRows(int width, int height, IntUnaryOperator rowColor) {
    ByteArrayOutputStream pixels = new ByteArrayOutputStream();
    Deflater deflater = new Deflater(Deflater.BEST_SPEED);
    try (DeflaterOutputStream zip = new DeflaterOutputStream(pixels, deflater)) {
      byte[] row = new byte[1 + width * 3];
      for (int y = 0; y < height; y++) {
        int rgb = rowColor.applyAsInt(y);
        for (int x = 0; x < width; x++) {
          row[1 + x * 3] = (byte) (rgb >> 16);
          row[2 + x * 3] = (byte) (rgb >> 8);
          row[3 + x * 3] = (byte) rgb;
        }
        zip.write(row);
      }
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    } finally {
      deflater.end();
    }
    return concat(
        pngSignature(),
        pngHeader(width, height),
        pngChunk("IDAT", pixels.toByteArray()),
        pngChunk("IEND", new byte[0]));
  }

  /**
   * PNG RGB, hay RGBA đặc khi {@code alpha}, 16 bit mỗi kênh, viết theo từng dòng như {@link
   * #pngRows}: mỗi kênh 8 bit của {@code rowColor(y)} được lặp lại ở cả hai byte.
   */
  static byte[] png16Rows(int width, int height, boolean alpha, IntUnaryOperator rowColor) {
    int channels = alpha ? 4 : 3;
    ByteArrayOutputStream pixels = new ByteArrayOutputStream();
    Deflater deflater = new Deflater(Deflater.BEST_SPEED);
    try (DeflaterOutputStream zip = new DeflaterOutputStream(pixels, deflater)) {
      byte[] row = new byte[1 + width * channels * 2];
      for (int y = 0; y < height; y++) {
        int rgb = rowColor.applyAsInt(y);
        int[] samples = {(rgb >> 16) & 0xFF, (rgb >> 8) & 0xFF, rgb & 0xFF, 0xFF};
        for (int x = 0; x < width; x++) {
          for (int c = 0; c < channels; c++) {
            int at = 1 + (x * channels + c) * 2;
            row[at] = (byte) samples[c];
            row[at + 1] = (byte) samples[c];
          }
        }
        zip.write(row);
      }
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    } finally {
      deflater.end();
    }
    ByteBuffer header = ByteBuffer.allocate(13);
    header.putInt(width).putInt(height).put((byte) 16).put((byte) (alpha ? 6 : 2)).put(new byte[3]);
    return concat(
        pngSignature(),
        pngChunk("IHDR", header.array()),
        pngChunk("IDAT", pixels.toByteArray()),
        pngChunk("IEND", new byte[0]));
  }

  private static byte[] pngSignature() {
    return new byte[] {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A};
  }

  private static byte[] pngHeader(int width, int height) {
    ByteBuffer header = ByteBuffer.allocate(13);
    header.putInt(width).putInt(height).put((byte) 8).put((byte) 2).put(new byte[3]);
    return pngChunk("IHDR", header.array());
  }

  private static byte[] pngChunk(String type, byte[] data) {
    ByteArrayOutputStream out = new ByteArrayOutputStream();
    try (DataOutputStream chunk = new DataOutputStream(out)) {
      byte[] name = ascii(type);
      chunk.writeInt(data.length);
      chunk.write(name);
      chunk.write(data);
      CRC32 crc = new CRC32();
      crc.update(name);
      crc.update(data);
      chunk.writeInt((int) crc.getValue());
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
    return out.toByteArray();
  }

  // ==== WebP ============================================================

  /**
   * WebP lossless dạng đơn giản (chỉ chunk VP8L). Mỗi kênh A, R, G, B có tối đa hai giá trị trên cả
   * ảnh: một giá trị tốn 0 bit mỗi điểm, hai giá trị tốn 1 bit.
   */
  static byte[] webp(int width, int height, boolean alpha, IntBinaryOperator argbAt) {
    return riff(webpChunk("VP8L", vp8l(width, height, alpha, argbAt)));
  }

  /**
   * WebP dạng mở rộng: VP8X, rồi ICCP khi có, VP8L, EXIF và XMP khi có. {@code null} là không có
   * chunk đó.
   */
  static byte[] webpExtended(
      int width,
      int height,
      boolean alpha,
      IntBinaryOperator argbAt,
      byte[] icc,
      byte[] exif,
      byte[] xmp) {
    int flags =
        (icc != null ? 0x20 : 0)
            | (alpha ? 0x10 : 0)
            | (exif != null ? 0x08 : 0)
            | (xmp != null ? 0x04 : 0);
    byte[] body = vp8xChunk(flags, width, height);
    if (icc != null) {
      body = concat(body, webpChunk("ICCP", icc));
    }
    body = concat(body, webpChunk("VP8L", vp8l(width, height, alpha, argbAt)));
    if (exif != null) {
      body = concat(body, webpChunk("EXIF", exif));
    }
    if (xmp != null) {
      body = concat(body, webpChunk("XMP ", xmp));
    }
    return riff(body);
  }

  /** RIFF, WEBP và chunk VP8L chỉ có header của một ảnh {@code width} x {@code height}. */
  static byte[] webpHeaderOnly(int width, int height) {
    BitWriter bits = new BitWriter();
    bits.write(0x2F, 8);
    bits.write(width - 1, 14);
    bits.write(height - 1, 14);
    bits.write(0, 1);
    bits.write(0, 3);
    return riff(webpChunk("VP8L", concat(bits.toByteArray(), new byte[READER_LOOKAHEAD])));
  }

  /**
   * WebP lossy (VP8) chỉ có header của một ảnh {@code width} x {@code height}: dạng đơn giản, hay
   * VP8X có cờ alpha rồi chunk ALPH khi {@code alpha}. Không có dữ liệu ảnh, nên giải mã thì lỗi.
   */
  static byte[] webpLossyHeaderOnly(int width, int height, boolean alpha) {
    if (!alpha) {
      return webpOf(vp8Chunk(width, height));
    }
    return webpOf(
        vp8xChunk(0x10, width, height), webpChunk("ALPH", new byte[1]), vp8Chunk(width, height));
  }

  /** RIFF và WEBP quanh các chunk đã có header. */
  static byte[] webpOf(byte[]... chunks) {
    return riff(concat(chunks));
  }

  /** Chunk VP8X với các cờ {@code flags} (alpha 0x10, animation 0x02) và kích thước canvas. */
  static byte[] vp8xChunk(int flags, int width, int height) {
    ByteBuffer header = ByteBuffer.allocate(10).order(ByteOrder.LITTLE_ENDIAN);
    header.put((byte) flags).put(new byte[3]);
    putUint24(header, width - 1);
    putUint24(header, height - 1);
    return webpChunk("VP8X", header.array());
  }

  /** Chunk {@code VP8 } chỉ có frame header của một key frame, theo RFC 6386 mục 9.1. */
  static byte[] vp8Chunk(int width, int height) {
    ByteBuffer frame = ByteBuffer.allocate(10).order(ByteOrder.LITTLE_ENDIAN);
    int tag = (1 << 4) | (1 << 5); // key frame, version 0, show_frame, first partition 1 byte
    frame.put((byte) tag).put((byte) (tag >> 8)).put((byte) (tag >> 16));
    frame.put((byte) 0x9D).put((byte) 0x01).put((byte) 0x2A);
    frame.putShort((short) width).putShort((short) height);
    return webpChunk("VP8 ", concat(frame.array(), new byte[READER_LOOKAHEAD]));
  }

  /**
   * WebP lossy dạng mở rộng: VP8X với cờ của các chunk có mặt, rồi ICCP, ALPH, chunk {@code vp8},
   * EXIF và XMP. {@code null} là không có chunk đó; {@code alpha} là dữ liệu của chunk ALPH.
   */
  static byte[] lossyWebpExtended(
      int width, int height, byte[] alpha, byte[] vp8, byte[] icc, byte[] exif, byte[] xmp) {
    int flags =
        (icc != null ? 0x20 : 0)
            | (alpha != null ? 0x10 : 0)
            | (exif != null ? 0x08 : 0)
            | (xmp != null ? 0x04 : 0);
    byte[] body = vp8xChunk(flags, width, height);
    if (icc != null) {
      body = concat(body, webpChunk("ICCP", icc));
    }
    if (alpha != null) {
      body = concat(body, webpChunk("ALPH", alpha));
    }
    body = concat(body, vp8);
    if (exif != null) {
      body = concat(body, webpChunk("EXIF", exif));
    }
    if (xmp != null) {
      body = concat(body, webpChunk("XMP ", xmp));
    }
    return riff(body);
  }

  /** Chunk đầu tiên có fourCC {@code fourCc} ở cấp ngoài cùng của {@code webp}, cả header. */
  static byte[] webpChunkOf(byte[] webp, String fourCc) {
    int pos = 12;
    while (pos + 8 <= webp.length) {
      int size = ByteBuffer.wrap(webp, pos + 4, 4).order(ByteOrder.LITTLE_ENDIAN).getInt();
      int end = pos + 8 + size + (size & 1);
      if (new String(webp, pos, 4, StandardCharsets.ISO_8859_1).equals(fourCc)) {
        return Arrays.copyOfRange(webp, pos, Math.min(end, webp.length));
      }
      pos = end;
    }
    throw new IllegalArgumentException("No " + fourCc + " chunk");
  }

  /** Dữ liệu của chunk ALPH không nén (compression 0): một byte header, rồi alpha của mỗi điểm. */
  static byte[] uncompressedAlpha(int width, int height, IntBinaryOperator alphaAt) {
    byte[] data = new byte[1 + width * height];
    for (int y = 0; y < height; y++) {
      for (int x = 0; x < width; x++) {
        data[1 + y * width + x] = (byte) alphaAt.applyAsInt(x, y);
      }
    }
    return data;
  }

  /** WebP động: VP8X có cờ animation, ANIM, rồi các chunk ANMF {@code frames}. */
  static byte[] animatedWebp(int width, int height, byte[]... frames) {
    return webpOf(vp8xChunk(0x02, width, height), webpChunk("ANIM", new byte[6]), concat(frames));
  }

  /**
   * Chunk ANMF của một frame {@code width} x {@code height} ở góc trên trái, chứa {@code chunks}.
   */
  static byte[] anmfChunk(int width, int height, byte[]... chunks) {
    ByteBuffer header = ByteBuffer.allocate(16).order(ByteOrder.LITTLE_ENDIAN);
    putUint24(header, 0);
    putUint24(header, 0);
    putUint24(header, width - 1);
    putUint24(header, height - 1);
    putUint24(header, 100);
    header.put((byte) 0);
    return webpChunk("ANMF", concat(header.array(), concat(chunks)));
  }

  /**
   * WebP lossless {@code width} x {@code height} như file đầu của security trên PR #63: entropy
   * image 1 x 1 chọn nhóm prefix code {@code lastGroup}, nên decoder đọc {@code lastGroup + 1}
   * nhóm, mỗi nhóm 5 mã một ký hiệu, dù ảnh nhỏ tới đâu.
   */
  static byte[] losslessWebpWithPrefixGroups(int width, int height, int lastGroup) {
    BitWriter bits = new BitWriter();
    bits.write(0x2F, 8);
    bits.write(width - 1, 14);
    bits.write(height - 1, 14);
    bits.write(0, 1);
    bits.write(0, 3);
    prefixGroupStream(bits, lastGroup);
    return riff(webpChunk("VP8L", concat(bits.toByteArray(), new byte[READER_LOOKAHEAD])));
  }

  /**
   * Dữ liệu của chunk ALPH nén lossless (compression 1) như file thứ hai của security: image-stream
   * của VP8L với {@code lastGroup + 1} nhóm prefix code.
   */
  static byte[] losslessAlphaWithPrefixGroups(int lastGroup) {
    BitWriter bits = new BitWriter();
    prefixGroupStream(bits, lastGroup);
    return concat(new byte[] {1}, bits.toByteArray(), new byte[READER_LOOKAHEAD]);
  }

  /** Image-stream của VP8L: không transform, entropy image 1 x 1, rồi mọi nhóm prefix code. */
  private static void prefixGroupStream(BitWriter bits, int lastGroup) {
    bits.write(0, 1); // không transform
    bits.write(0, 1); // không color cache
    bits.write(1, 1); // có meta prefix code
    bits.write(7, 3); // mỗi điểm của entropy image phủ 512 x 512
    bits.write(0, 1); // entropy image: không color cache
    simpleCode(bits, new int[] {lastGroup & 0xFF}); // green: byte thấp của số nhóm
    simpleCode(bits, new int[] {lastGroup >> 8}); // red: byte cao
    simpleCode(bits, new int[] {0});
    simpleCode(bits, new int[] {0});
    simpleCode(bits, new int[] {0});
    for (int group = 0; group <= lastGroup; group++) {
      for (int code = 0; code < 5; code++) {
        simpleCode(bits, new int[] {0});
      }
    }
  }

  /**
   * WebP lossy viết bằng libwebp, ở {@code src/test/resources/media/webp/} (xem README ở đó):
   * ImageIO không có writer WebP, và VP8 lossy quá dài để viết bằng tay như VP8L.
   */
  static byte[] webpResource(String name) {
    try (var in = ImageFixtures.class.getResourceAsStream("/media/webp/" + name)) {
      if (in == null) {
        throw new IllegalArgumentException("No test image " + name);
      }
      return in.readAllBytes();
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  private static byte[] vp8l(int width, int height, boolean alpha, IntBinaryOperator argbAt) {
    // Giá trị của mỗi kênh, theo thứ tự prefix code của VP8L: G, R, B, A.
    int[] shifts = {8, 16, 0, 24};
    int[][] symbols = new int[4][];
    for (int channel = 0; channel < 4; channel++) {
      TreeSet<Integer> values = new TreeSet<>();
      for (int y = 0; y < height && values.size() <= 2; y++) {
        for (int x = 0; x < width && values.size() <= 2; x++) {
          values.add((argbAt.applyAsInt(x, y) >>> shifts[channel]) & 0xFF);
        }
      }
      if (values.size() > 2) {
        throw new IllegalArgumentException("A WebP fixture takes up to two values per channel");
      }
      symbols[channel] = values.stream().mapToInt(Integer::intValue).toArray();
    }
    BitWriter bits = new BitWriter();
    bits.write(0x2F, 8);
    bits.write(width - 1, 14);
    bits.write(height - 1, 14);
    bits.write(alpha ? 1 : 0, 1);
    bits.write(0, 3); // version
    bits.write(0, 1); // không transform
    bits.write(0, 1); // không color cache
    bits.write(0, 1); // không meta prefix code
    for (int[] channel : symbols) {
      simpleCode(bits, channel);
    }
    simpleCode(bits, new int[] {0}); // distance: không dùng
    for (int y = 0; y < height; y++) {
      for (int x = 0; x < width; x++) {
        int argb = argbAt.applyAsInt(x, y);
        for (int channel = 0; channel < 4; channel++) {
          if (symbols[channel].length == 2) {
            int value = (argb >>> shifts[channel]) & 0xFF;
            bits.write(value == symbols[channel][1] ? 1 : 0, 1);
          }
        }
      }
    }
    return concat(bits.toByteArray(), new byte[READER_LOOKAHEAD]);
  }

  /** Prefix code "simple" của VP8L: 1 hay 2 ký hiệu, tăng dần, nên ký hiệu nhỏ có mã 0. */
  private static void simpleCode(BitWriter bits, int[] symbols) {
    bits.write(1, 1);
    bits.write(symbols.length - 1, 1);
    if (symbols[0] < 2) {
      bits.write(0, 1);
      bits.write(symbols[0], 1);
    } else {
      bits.write(1, 1);
      bits.write(symbols[0], 8);
    }
    if (symbols.length == 2) {
      bits.write(symbols[1], 8);
    }
  }

  private static byte[] riff(byte[] chunks) {
    ByteBuffer header = ByteBuffer.allocate(12).order(ByteOrder.LITTLE_ENDIAN);
    header.put(ascii("RIFF")).putInt(4 + chunks.length).put(ascii("WEBP"));
    return concat(header.array(), chunks);
  }

  /** Chunk WebP: fourCC, kích thước little-endian, dữ liệu, đệm cho chẵn. */
  static byte[] webpChunk(String fourCc, byte[] data) {
    ByteBuffer header = ByteBuffer.allocate(8).order(ByteOrder.LITTLE_ENDIAN);
    header.put(ascii(fourCc)).putInt(data.length);
    byte[] padding = new byte[data.length & 1];
    return concat(header.array(), data, padding);
  }

  private static void putUint24(ByteBuffer buffer, int value) {
    buffer.put((byte) value).put((byte) (value >> 8)).put((byte) (value >> 16));
  }

  /** Ghi bit theo thứ tự của VP8L: bit thấp trước, trong mỗi byte và trong mỗi giá trị. */
  private static final class BitWriter {
    private final ByteArrayOutputStream out = new ByteArrayOutputStream();
    private int current;
    private int used;

    void write(int value, int count) {
      for (int i = 0; i < count; i++) {
        current |= ((value >>> i) & 1) << used;
        used++;
        if (used == 8) {
          out.write(current);
          current = 0;
          used = 0;
        }
      }
    }

    byte[] toByteArray() {
      if (used > 0) {
        out.write(current);
        current = 0;
        used = 0;
      }
      return out.toByteArray();
    }
  }

  // ==== Byte ===========================================================

  static byte[] ascii(String text) {
    return text.getBytes(StandardCharsets.ISO_8859_1);
  }

  static byte[] concat(byte[]... parts) {
    ByteArrayOutputStream out = new ByteArrayOutputStream();
    for (byte[] part : parts) {
      out.writeBytes(part);
    }
    return out.toByteArray();
  }

  private static byte[] deflate(byte[] data) {
    ByteArrayOutputStream out = new ByteArrayOutputStream();
    try (DeflaterOutputStream zip = new DeflaterOutputStream(out)) {
      zip.write(data);
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
    return out.toByteArray();
  }
}
