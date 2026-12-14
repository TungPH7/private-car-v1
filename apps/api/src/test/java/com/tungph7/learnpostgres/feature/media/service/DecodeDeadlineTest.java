package com.tungph7.learnpostgres.feature.media.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.image.BufferedImage;
import java.time.Duration;
import java.util.Collections;
import java.util.Iterator;
import java.util.List;
import java.util.function.Consumer;

import javax.imageio.ImageReadParam;
import javax.imageio.ImageReader;
import javax.imageio.ImageTypeSpecifier;
import javax.imageio.metadata.IIOMetadata;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/**
 * Hạn giờ giải mã: lần gọi lại nào của reader cũng kiểm hạn, và gọi {@code abort()} một lần khi đã
 * quá hạn. ImageNormalizerTest kiểm nó với reader thật.
 */
class DecodeDeadlineTest {

  /** Mọi lần gọi lại của IIOReadProgressListener và IIOReadUpdateListener. */
  private static final List<Consumer<DecodeDeadline>> CALLBACKS =
      List.of(
          d -> d.sequenceStarted(null, 0),
          d -> d.sequenceComplete(null),
          d -> d.imageStarted(null, 0),
          d -> d.imageProgress(null, 50f),
          d -> d.imageComplete(null),
          d -> d.thumbnailStarted(null, 0, 0),
          d -> d.thumbnailProgress(null, 50f),
          d -> d.thumbnailComplete(null),
          d -> d.readAborted(null),
          d -> d.passStarted(null, null, 0, 0, 0, 0, 0, 1, 1, null),
          d -> d.imageUpdate(null, null, 0, 0, 1, 1, 1, 1, null),
          d -> d.passComplete(null, null),
          d -> d.thumbnailPassStarted(null, null, 0, 0, 0, 0, 0, 1, 1, null),
          d -> d.thumbnailUpdate(null, null, 0, 0, 1, 1, 1, 1, null),
          d -> d.thumbnailPassComplete(null, null));

  @ParameterizedTest(name = "callback {0}")
  @ValueSource(ints = {0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14})
  void everyCallbackPastTheDeadline_abortsTheReaderOnce(int callback) {
    StubReader reader = new StubReader();
    DecodeDeadline deadline = DecodeDeadline.watch(reader, Duration.ZERO);

    CALLBACKS.get(callback).accept(deadline);
    CALLBACKS.get(callback).accept(deadline);

    assertThat(deadline.expired()).isTrue();
    assertThat(reader.aborts).isEqualTo(1);
  }

  @Test
  void callbacksBeforeTheDeadline_doNotAbortTheReader() {
    StubReader reader = new StubReader();
    DecodeDeadline deadline = DecodeDeadline.watch(reader, Duration.ofHours(1));

    for (Consumer<DecodeDeadline> callback : CALLBACKS) {
      callback.accept(deadline);
    }

    assertThat(deadline.expired()).isFalse();
    assertThat(reader.aborts).isZero();
    assertThat(deadline.elapsed()).isLessThan(Duration.ofHours(1));
  }

  /** Reader không đọc gì, chỉ đếm số lần bị abort. */
  private static final class StubReader extends ImageReader {
    private int aborts;

    StubReader() {
      super(null);
    }

    @Override
    public void abort() {
      aborts++;
    }

    @Override
    public int getNumImages(boolean allowSearch) {
      return 1;
    }

    @Override
    public int getWidth(int imageIndex) {
      return 1;
    }

    @Override
    public int getHeight(int imageIndex) {
      return 1;
    }

    @Override
    public Iterator<ImageTypeSpecifier> getImageTypes(int imageIndex) {
      return Collections.emptyIterator();
    }

    @Override
    public IIOMetadata getStreamMetadata() {
      return null;
    }

    @Override
    public IIOMetadata getImageMetadata(int imageIndex) {
      return null;
    }

    @Override
    public BufferedImage read(int imageIndex, ImageReadParam param) {
      return null;
    }
  }
}
