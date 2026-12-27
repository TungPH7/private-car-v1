package com.tungph7.learnpostgres.feature.media.service;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.plugins.jpeg.JPEGImageWriteParam;
import javax.imageio.stream.MemoryCacheImageOutputStream;

/** Ghi JPEG không metadata, cho mọi ảnh mà api lưu (NFR13 của PCAR-52, NFR9 của PCAR-154). */
public final class JpegEncoder {

  private JpegEncoder() {}

  /**
   * @param image ảnh RGB, không có kênh trong suốt
   * @param quality chất lượng nén, từ 0 tới 1
   * @return file JPEG chỉ có APP0 của JFIF, bảng lượng tử và Huffman, và dữ liệu ảnh
   */
  public static byte[] encode(BufferedImage image, float quality) {
    ImageWriter writer = ImageIO.getImageWritersByFormatName("jpeg").next();
    ByteArrayOutputStream out = new ByteArrayOutputStream();
    try (MemoryCacheImageOutputStream output = new MemoryCacheImageOutputStream(out)) {
      writer.setOutput(output);
      ImageWriteParam param = writer.getDefaultWriteParam();
      param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
      param.setCompressionQuality(quality);
      if (param instanceof JPEGImageWriteParam jpeg) {
        jpeg.setOptimizeHuffmanTables(true);
      }
      // Không metadata: writer chỉ ghi APP0 của JFIF, bảng lượng tử và Huffman.
      writer.write(null, new IIOImage(image, null, null), param);
    } catch (IOException e) {
      throw new IllegalStateException("Could not write the JPEG", e);
    } finally {
      writer.dispose();
    }
    return out.toByteArray();
  }
}
