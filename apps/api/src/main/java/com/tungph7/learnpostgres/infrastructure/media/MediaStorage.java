package com.tungph7.learnpostgres.infrastructure.media;

import java.util.List;
import java.util.Optional;

/**
 * Nơi lưu ảnh của api (ADR-0008, NFR19): bucket S3 riêng của Development, Staging, Production, hay
 * thư mục ở máy của lane, CI và E2E. {@code app.media.storage} chọn bản.
 *
 * <p>Mỗi ảnh là một object {@code images/<key>.jpg}, key do {@link MediaKeys#newKey()} tạo. Mọi
 * thao tác kiểm key, hay tiền tố, trước khi chạm tới nơi lưu: key sai thì {@link
 * IllegalArgumentException}. Nơi lưu lỗi thì {@link MediaStorageException}.
 */
public interface MediaStorage {

  /**
   * Lưu byte JPEG của một ảnh mới. Không ghi đè: ảnh mới là key mới.
   *
   * @throws MediaStorageException khi object của key đã có, hay nơi lưu lỗi
   */
  void put(String key, byte[] jpeg);

  /**
   * @return byte JPEG của ảnh; rỗng khi không có object của key
   * @throws MediaStorageException khi nơi lưu lỗi
   */
  Optional<byte[]> get(String key);

  /**
   * Xóa object của key. Không có object đó thì không làm gì, nên gọi lại không sao.
   *
   * @throws MediaStorageException khi nơi lưu lỗi
   */
  void delete(String key);

  /**
   * Các object {@code images/<key>.jpg} có key bắt đầu bằng {@code keyPrefix}, xếp theo key. Bỏ qua
   * object nào không có tên như vậy.
   *
   * @param keyPrefix 0 tới 32 chữ hex thường; chuỗi rỗng là mọi ảnh
   * @throws MediaStorageException khi nơi lưu lỗi
   */
  List<StoredMedia> list(String keyPrefix);

  /**
   * Chạy trước các thao tác của lần tải ảnh lên, lúc api sẵn sàng, để lần tải đầu không phải nạp
   * class và mở kết nối (QA fail của PCAR-59). Không ghi và không xóa gì. Bản mặc định đọc danh
   * sách ảnh của một key mới, nên không thấy ảnh nào.
   *
   * @throws MediaStorageException khi nơi lưu lỗi
   */
  default void warmUp() {
    list(MediaKeys.newKey());
  }

  /**
   * {@code true} khi chỉ database của api này ghi vào nơi lưu, như bucket S3 của một môi trường:
   * object không có dòng {@code app.images} nào là object bỏ lại, và việc dọn xóa được nó.
   *
   * <p>Mặc định {@code false}: nơi lưu mà api khác có thể ghi vào, như thư mục ở máy mà các lane
   * dùng chung, giữ mọi object không có dòng, vì dòng của nó có thể nằm ở database khác.
   */
  default boolean isDedicatedToOneDatabase() {
    return false;
  }
}
