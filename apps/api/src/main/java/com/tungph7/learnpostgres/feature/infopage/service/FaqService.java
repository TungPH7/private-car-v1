package com.tungph7.learnpostgres.feature.infopage.service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ConflictException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.common.error.NotFoundException;
import com.tungph7.learnpostgres.feature.infopage.dto.AdminFaqItem;
import com.tungph7.learnpostgres.feature.infopage.dto.AdminFaqListResponse;
import com.tungph7.learnpostgres.feature.infopage.dto.FaqItemInput;
import com.tungph7.learnpostgres.feature.infopage.dto.FaqListInput;
import com.tungph7.learnpostgres.feature.infopage.dto.FaqTranslation;
import com.tungph7.learnpostgres.feature.infopage.dto.UpdateFaqItemInput;
import com.tungph7.learnpostgres.feature.infopage.repository.FaqRepository;
import com.tungph7.learnpostgres.feature.infopage.repository.FaqRepository.LockedItem;
import com.tungph7.learnpostgres.feature.infopage.repository.FaqRepository.Placement;

/**
 * FAQ của admin (API Contract "FAQ của admin" của plan PCAR-152, cùng mục "Sửa sau review của PR
 * #132" của PCAR-162; AC20, AC21): danh sách, thêm, sửa, xóa một câu, và lưu thứ tự cùng công tắc
 * của cả danh sách. {@code SecurityConfig} đòi quyền {@code info-page:manage}.
 *
 * <p>Một lần lưu là một transaction (NFR14), và mọi lần ghi khóa cả FAQ ({@link
 * FaqRepository#lock}) nên chạy lần lượt. Log ghi tài khoản, hành động và id, không ghi chữ
 * (NFR10).
 */
@Service
public class FaqService {

  /** Số câu tối đa, kể cả câu đang tắt (NFR7). */
  static final int MAX_ITEMS = 60;

  private static final Logger log = LoggerFactory.getLogger(FaqService.class);

  private final FaqRepository repository;
  private final ApplicationEventPublisher events;

  public FaqService(FaqRepository repository, ApplicationEventPublisher events) {
    this.repository = repository;
    this.events = events;
  }

  /** Mọi câu, kể cả câu đang tắt, theo thứ tự nhóm rồi thứ tự trong nhóm. */
  @Transactional(readOnly = true)
  public AdminFaqListResponse list() {
    return new AdminFaqListResponse(repository.findAll());
  }

  /**
   * Thêm một câu ở cuối nhóm của nó, rồi nhờ web làm mới sau khi commit.
   *
   * @param createdBy tài khoản của access token
   * @throws BadRequestException {@code VALIDATION_FAILED} khi một ô sai; không gì được lưu
   * @throws ConflictException {@code FAQ_LIMIT_REACHED} khi đã có {@value #MAX_ITEMS} câu; không gì
   *     được lưu
   */
  @Transactional
  public AdminFaqItem create(UUID createdBy, FaqItemInput input) {
    Map<String, FaqTranslation> translations = FaqInputRules.check(input, repository.locales());
    List<LockedItem> current = repository.lock();
    if (current.size() >= MAX_ITEMS) {
      throw new ConflictException(
          ErrorCode.FAQ_LIMIT_REACHED,
          "The FAQ already has %d questions: delete one before adding another."
              .formatted(MAX_ITEMS));
    }
    UUID id =
        repository.insert(
            input.group(),
            endOf(input.group(), current),
            input.isVisible(),
            translations,
            createdBy.toString());
    events.publishEvent(new InfoPagesChanged());
    log.info("FAQ item {} created by {}", id, createdBy);
    return view(id);
  }

  /**
   * Thay nội dung mọi ngôn ngữ, nhóm và công tắc của câu {@code id}, rồi nhờ web làm mới sau khi
   * commit. Câu giữ chỗ của nó; đổi nhóm thì nó về cuối nhóm mới. Mỗi lần lưu tăng {@code version}
   * của câu này, không của câu nào khác.
   *
   * @param updatedBy tài khoản của access token
   * @throws BadRequestException {@code VALIDATION_FAILED} khi một ô sai; không gì được lưu
   * @throws NotFoundException {@code RESOURCE_NOT_FOUND} khi không có câu {@code id}
   * @throws ConflictException {@code OPTIMISTIC_LOCK_CONFLICT} khi câu đã đổi từ lúc hộp thoại đọc
   *     {@code version}; không gì được lưu
   */
  @Transactional
  public AdminFaqItem update(UUID updatedBy, UUID id, UpdateFaqItemInput input) {
    Map<String, FaqTranslation> translations = FaqInputRules.check(input, repository.locales());
    List<LockedItem> current = repository.lock();
    LockedItem item = find(id, current);
    if (item.version() != input.version()) {
      throw new ConflictException(
          ErrorCode.OPTIMISTIC_LOCK_CONFLICT,
          "This question was saved somewhere else since the form was opened: reload it and edit it"
              + " again.");
    }
    int position =
        item.group().equals(input.group()) ? item.position() : endOf(input.group(), current);
    repository.update(
        id, input.group(), position, input.isVisible(), translations, updatedBy.toString());
    events.publishEvent(new InfoPagesChanged());
    log.info("FAQ item {} updated by {}", id, updatedBy);
    return view(id);
  }

  /**
   * Xóa câu {@code id} cùng các bản dịch, rồi nhờ web làm mới sau khi commit. Các câu khác giữ
   * nguyên {@code position} và {@code version}, nên tab đang mở danh sách vẫn lưu được sau khi bỏ
   * câu này.
   *
   * @param deletedBy tài khoản của access token
   * @throws NotFoundException {@code RESOURCE_NOT_FOUND} khi không có câu {@code id}
   */
  @Transactional
  public void delete(UUID deletedBy, UUID id) {
    find(id, repository.lock());
    repository.delete(id);
    events.publishEvent(new InfoPagesChanged());
    log.info("FAQ item {} deleted by {}", id, deletedBy);
  }

  /**
   * Lưu thứ tự và công tắc của cả danh sách, rồi nhờ web làm mới sau khi commit. Chỉ câu đổi chỗ
   * hay đổi công tắc được ghi và tăng {@code version}; không câu nào đổi thì không ghi gì và không
   * nhờ web làm mới.
   *
   * @param savedBy tài khoản của access token
   * @throws BadRequestException {@code VALIDATION_FAILED} khi thiếu một phần, hay một câu có mặt
   *     hai lần
   * @throws ConflictException {@code FAQ_LIST_STALE} khi danh sách đã đổi từ lúc được tải: tập câu
   *     khác tập trong DB, hay một câu có {@code version} khác; không gì được lưu
   */
  @Transactional
  public void saveList(UUID savedBy, FaqListInput input) {
    FaqInputRules.checkList(input);
    List<LockedItem> current = repository.lock();
    if (!versions(input).equals(versions(current))) {
      throw new ConflictException(
          ErrorCode.FAQ_LIST_STALE,
          "The FAQ was changed somewhere else since the list was loaded: reload the list and try"
              + " again.");
    }
    List<Placement> changes = changes(input, current);
    if (changes.isEmpty()) {
      return;
    }
    repository.place(changes, savedBy.toString());
    events.publishEvent(new InfoPagesChanged());
    log.info("FAQ list saved by {}: {}", savedBy, changes.stream().map(Placement::id).toList());
  }

  /**
   * Những câu có chỗ hay công tắc mới. Các câu của một nhóm chia lại đúng những {@code position} mà
   * nhóm đang có, nên chỗ trống sau khi một câu bị xóa không làm câu nào thành đã đổi.
   *
   * @param current mọi câu, theo {@code position}
   */
  private static List<Placement> changes(FaqListInput input, List<LockedItem> current) {
    Map<UUID, LockedItem> byId =
        current.stream().collect(Collectors.toMap(LockedItem::id, Function.identity()));
    Map<String, Iterator<Integer>> positions = new HashMap<>();
    current.stream()
        .collect(
            Collectors.groupingBy(
                LockedItem::group, Collectors.mapping(LockedItem::position, Collectors.toList())))
        .forEach((group, ofGroup) -> positions.put(group, ofGroup.iterator()));
    List<Placement> changes = new ArrayList<>();
    for (FaqListInput.Entry entry : input.items()) {
      LockedItem item = byId.get(entry.id());
      int position = positions.get(item.group()).next();
      if (position != item.position() || entry.isVisible() != item.isVisible()) {
        changes.add(new Placement(item.id(), position, entry.isVisible()));
      }
    }
    return changes;
  }

  private static Map<UUID, Long> versions(FaqListInput input) {
    return input.items().stream()
        .collect(Collectors.toMap(FaqListInput.Entry::id, FaqListInput.Entry::version));
  }

  private static Map<UUID, Long> versions(List<LockedItem> items) {
    return items.stream().collect(Collectors.toMap(LockedItem::id, LockedItem::version));
  }

  /** Chỗ sau câu cuối của nhóm {@code group}. */
  private static int endOf(String group, List<LockedItem> items) {
    return items.stream()
            .filter(item -> item.group().equals(group))
            .mapToInt(LockedItem::position)
            .max()
            .orElse(0)
        + 1;
  }

  private static LockedItem find(UUID id, List<LockedItem> items) {
    return items.stream()
        .filter(item -> item.id().equals(id))
        .findFirst()
        .orElseThrow(FaqService::notFound);
  }

  /** Câu như {@code list} trả, đọc trong transaction đang chạy. */
  private AdminFaqItem view(UUID id) {
    return repository.find(id).orElseThrow(FaqService::notFound);
  }

  private static NotFoundException notFound() {
    return new NotFoundException(
        ErrorCode.RESOURCE_NOT_FOUND, "No question of the FAQ has this id.");
  }
}
