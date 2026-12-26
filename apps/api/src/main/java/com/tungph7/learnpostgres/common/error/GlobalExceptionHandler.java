package com.tungph7.learnpostgres.common.error;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Stream;

import jakarta.servlet.http.HttpServletRequest;

import org.apache.catalina.connector.ClientAbortException;
import org.apache.tomcat.util.http.fileupload.FileUploadException;
import org.apache.tomcat.util.http.fileupload.MultipartStream.MalformedStreamException;
import org.apache.tomcat.util.http.fileupload.impl.IOFileUploadException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.MethodParameter;
import org.springframework.dao.ConcurrencyFailureException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.validation.method.ParameterErrors;
import org.springframework.validation.method.ParameterValidationResult;
import org.springframework.web.HttpMediaTypeNotAcceptableException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingRequestHeaderException;
import org.springframework.web.bind.MissingRequestValueException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.servlet.NoHandlerFoundException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/**
 * Handler exception toàn cục cho REST API.
 *
 * <p>Bao phủ: 1) BusinessException + subclass (custom 4xx/5xx). 2) Spring framework exceptions phổ
 * biến. 3) JPA/Hibernate exceptions (optimistic lock, data integrity). 4) Catch-all Exception → 500
 * không leak.
 *
 * <p>Logging policy (xem file 01 mục 4): - 4xx: WARN, không stacktrace. - 5xx: ERROR, có
 * stacktrace.
 *
 * <p>Body luôn application/problem+json (Spring tự set khi return ProblemDetail).
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

  private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

  private final ProblemDetailFactory problemFactory;

  public GlobalExceptionHandler(ProblemDetailFactory problemFactory) {
    this.problemFactory = problemFactory;
  }

  // =================================================================
  // 1. Business exceptions (4xx do logic; 5xx hiếm)
  // =================================================================

  @ExceptionHandler(BusinessException.class)
  public ResponseEntity<ProblemDetail> handleBusiness(
      BusinessException ex, HttpServletRequest request) {
    if (ex.getStatus().is5xxServerError()) {
      log.error(
          "Business 5xx [{}] at {}: {}", ex.getCode(), request.getRequestURI(), ex.getDetail(), ex);
    } else {
      log.warn(
          "Business {} [{}] at {}: {}",
          ex.getStatus().value(),
          ex.getCode(),
          request.getRequestURI(),
          ex.getDetail());
    }
    ProblemDetail body = problemFactory.from(ex, request);
    return ResponseEntity.status(ex.getStatus()).body(body);
  }

  // =================================================================
  // 2. Spring framework exceptions
  // =================================================================

  /**
   * Body JSON không parse được (sai cú pháp, kiểu sai, missing required). Thường do client gửi
   * `price: "abc"` thay vì number.
   */
  @ExceptionHandler(HttpMessageNotReadableException.class)
  public ResponseEntity<ProblemDetail> handleNotReadable(
      HttpMessageNotReadableException ex, HttpServletRequest request) {
    log.warn("Malformed request body at {}: {}", request.getRequestURI(), rootMessage(ex));
    // KHÔNG echo ex.getMessage() — Jackson message đôi khi tiết lộ field internal.
    ProblemDetail body =
        problemFactory.from(
            ErrorCode.MALFORMED_REQUEST,
            HttpStatus.BAD_REQUEST,
            "Request body could not be read. Check JSON syntax and field types.",
            request);
    return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
  }

  /**
   * @PathVariable / @RequestParam sai kiểu (vd UUID không hợp lệ ở /places/{placeId}).
   */
  @ExceptionHandler(MethodArgumentTypeMismatchException.class)
  public ResponseEntity<ProblemDetail> handleTypeMismatch(
      MethodArgumentTypeMismatchException ex, HttpServletRequest request) {
    String paramName = ex.getName();
    Object rejectedValue = ex.getValue();
    String expectedType =
        ex.getRequiredType() != null ? ex.getRequiredType().getSimpleName() : "unknown";
    String detail =
        "Parameter '%s' has invalid value '%s' (expected: %s)."
            .formatted(paramName, rejectedValue, expectedType);

    log.warn("Type mismatch at {}: {}", request.getRequestURI(), detail);

    Map<String, Object> extra = new LinkedHashMap<>();
    extra.put("parameter", paramName);
    extra.put("rejectedValue", rejectedValue);
    extra.put("expectedType", expectedType);

    ProblemDetail body =
        problemFactory.from(
            ErrorCode.INVALID_PARAMETER, HttpStatus.BAD_REQUEST, detail, request, extra);
    return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
  }

  /**
   * Thiếu một giá trị bắt buộc của request: {@code @RequestParam}, {@code @RequestHeader},
   * {@code @CookieValue}, ... Client gọi thiếu tham số là lỗi 400, không phải 500.
   *
   * <p>Bắt ở {@link MissingRequestValueException} (lớp cha) thay vì riêng {@code
   * MissingServletRequestParameterException}: mọi kiểu "thiếu giá trị" đều cùng một câu trả lời, và
   * không phải thêm handler mỗi lần dùng tới một nguồn giá trị mới.
   *
   * <p>Hai nguồn hay gặp có detail riêng kèm tên của giá trị thiếu: query param, và header. Message
   * gốc của Spring nhắc cả kiểu tham số Java ("for method parameter type String") — chi tiết cài
   * đặt, không đưa ra client.
   */
  @ExceptionHandler(MissingRequestValueException.class)
  public ResponseEntity<ProblemDetail> handleMissingRequestValue(
      MissingRequestValueException ex, HttpServletRequest request) {
    String detail = "Thiếu giá trị bắt buộc của request: " + ex.getMessage();

    log.warn("Missing request value at {}: {}", request.getRequestURI(), ex.getMessage());

    Map<String, Object> extra = new LinkedHashMap<>();
    if (ex instanceof MissingServletRequestParameterException missingParam) {
      extra.put("parameter", missingParam.getParameterName());
      extra.put("expectedType", missingParam.getParameterType());
      detail =
          "Thiếu tham số bắt buộc '%s' (%s)."
              .formatted(missingParam.getParameterName(), missingParam.getParameterType());
    } else if (ex instanceof MissingRequestHeaderException missingHeader) {
      extra.put("header", missingHeader.getHeaderName());
      detail = "Thiếu header bắt buộc '%s'.".formatted(missingHeader.getHeaderName());
    }

    ProblemDetail body =
        problemFactory.from(
            ErrorCode.INVALID_PARAMETER, HttpStatus.BAD_REQUEST, detail, request, extra);
    return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
  }

  /**
   * Bean Validation thất bại (folder 07 sẽ thêm @Valid + annotation). Folder 06 viết sẵn để folder
   * 07 plug-in không cần sửa lại.
   */
  @ExceptionHandler(MethodArgumentNotValidException.class)
  public ResponseEntity<ProblemDetail> handleValidation(
      MethodArgumentNotValidException ex, HttpServletRequest request) {
    List<Map<String, Object>> fieldErrors =
        ex.getBindingResult().getFieldErrors().stream()
            .map(
                fe -> validationError(fe.getField(), fe.getRejectedValue(), fe.getDefaultMessage()))
            .toList();

    log.warn(
        "Validation failed at {}: {} field error(s)", request.getRequestURI(), fieldErrors.size());

    return validationFailed(fieldErrors, request);
  }

  /**
   * Ràng buộc đặt thẳng lên tham số của method controller, vd {@code @Min(0) int page}.
   *
   * <p>Từ Spring 6.1, MVC tự validate các tham số đó và ném {@link
   * HandlerMethodValidationException} — một lớp KHÁC {@link MethodArgumentNotValidException}. Thiếu
   * handler này thì nó rơi xuống catch-all: 500 cho một lỗi rõ ràng của client, như {@code
   * ?page=-1}.
   *
   * <p>Cùng mã, cùng hình dạng {@code errors[]} với {@link #handleValidation} để client chỉ xử lý
   * một kiểu. {@link ParameterErrors} là tham số {@code @Valid @RequestBody} /
   * {@code @ModelAttribute} của một method CŨNG có ràng buộc trực tiếp: khi đó Spring gộp lỗi của
   * body vào exception này thay vì ném {@code MethodArgumentNotValidException}, nên vẫn báo theo
   * từng field.
   */
  @ExceptionHandler(HandlerMethodValidationException.class)
  public ResponseEntity<ProblemDetail> handleMethodValidation(
      HandlerMethodValidationException ex, HttpServletRequest request) {
    List<Map<String, Object>> errors =
        Stream.concat(
                ex.getParameterValidationResults().stream()
                    .flatMap(GlobalExceptionHandler::parameterErrors),
                // Ràng buộc trên CẢ BỘ tham số (hiếm) — không gắn với field nào.
                ex.getCrossParameterValidationResults().stream()
                    .map(error -> validationError(null, null, error.getDefaultMessage())))
            .toList();

    log.warn(
        "Parameter validation failed at {}: {} error(s)", request.getRequestURI(), errors.size());

    return validationFailed(errors, request);
  }

  private static Stream<Map<String, Object>> parameterErrors(ParameterValidationResult result) {
    if (result instanceof ParameterErrors bodyErrors) {
      return bodyErrors.getFieldErrors().stream()
          .map(fe -> validationError(fe.getField(), fe.getRejectedValue(), fe.getDefaultMessage()));
    }
    String parameter = requestName(result.getMethodParameter());
    return result.getResolvableErrors().stream()
        .map(error -> validationError(parameter, result.getArgument(), error.getDefaultMessage()));
  }

  /**
   * Tên của giá trị như CLIENT gửi: tên khai trong {@code @RequestHeader} / {@code @RequestParam} /
   * {@code @PathVariable}, không phải tên biến Java. {@code @RequestHeader("Idempotency-Key")
   * String idempotencyKey} báo {@code Idempotency-Key} — client không có cách nào biết tên {@code
   * idempotencyKey}.
   *
   * <p>Đọc {@code name()} là đủ dù code khai bằng {@code value}: tham số của handler method là
   * {@code SynthesizingMethodParameter}, Spring điền alias {@code name} ↔ {@code value} cho nhau.
   * Annotation không khai tên thì Spring cũng lấy tên biến Java làm tên trên request, nên quay về
   * tên đó là đúng.
   */
  private static String requestName(MethodParameter parameter) {
    String declared = "";
    if (parameter.getParameterAnnotation(RequestHeader.class) instanceof RequestHeader header) {
      declared = header.name();
    } else if (parameter.getParameterAnnotation(RequestParam.class) instanceof RequestParam param) {
      declared = param.name();
    } else if (parameter.getParameterAnnotation(PathVariable.class) instanceof PathVariable path) {
      declared = path.name();
    }
    return declared.isEmpty() ? parameter.getParameterName() : declared;
  }

  /**
   * Một phần tử của {@code errors[]} — schema {@code ProblemDetail} trong OpenAPI khai đúng 3 key.
   */
  private static Map<String, Object> validationError(
      String field, Object rejectedValue, String message) {
    Map<String, Object> error = new LinkedHashMap<>();
    error.put("field", field);
    error.put("rejectedValue", rejectedValue);
    error.put("message", message);
    return error;
  }

  private ResponseEntity<ProblemDetail> validationFailed(
      List<Map<String, Object>> errors, HttpServletRequest request) {
    ProblemDetail body =
        problemFactory.from(
            ErrorCode.VALIDATION_FAILED,
            HttpStatus.BAD_REQUEST,
            "Validation failed for %d field(s).".formatted(errors.size()),
            request,
            Map.of("errors", errors));
    return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
  }

  /**
   * HTTP method không được method handler nào support (vd PATCH /robots.txt khi controller chỉ có
   * GET).
   */
  @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
  public ResponseEntity<ProblemDetail> handleMethodNotSupported(
      HttpRequestMethodNotSupportedException ex, HttpServletRequest request) {
    String supported =
        ex.getSupportedHttpMethods() != null ? ex.getSupportedHttpMethods().toString() : "[]";
    String detail = "Method %s not supported. Supported: %s.".formatted(ex.getMethod(), supported);

    log.warn("Method not supported at {}: {}", request.getRequestURI(), detail);

    ProblemDetail body =
        problemFactory.from(
            ErrorCode.METHOD_NOT_SUPPORTED, HttpStatus.METHOD_NOT_ALLOWED, detail, request);
    return ResponseEntity.status(HttpStatus.METHOD_NOT_ALLOWED)
        .header("Allow", supported.replaceAll("[\\[\\]]", ""))
        .body(body);
  }

  /**
   * Header {@code Accept} không nhận kiểu nào endpoint trả được — vd {@code Accept: text/csv} cho
   * một endpoint JSON. 406 (RFC 9110 §15.5.7); body vẫn là problem+json, Spring ghi {@link
   * ProblemDetail} bằng kiểu đó dù {@code Accept} không nhận.
   *
   * <p>Spring chỉ biết lỗi này lúc ghi kết quả — method của controller đã chạy xong. Thiếu handler
   * này thì exception rơi xuống catch-all: 500 kèm log ERROR cho một lỗi của client.
   */
  @ExceptionHandler(HttpMediaTypeNotAcceptableException.class)
  public ResponseEntity<ProblemDetail> handleMediaTypeNotAcceptable(
      HttpMediaTypeNotAcceptableException ex, HttpServletRequest request) {
    String detail =
        "Không trả được kiểu nào trong header Accept. Kiểu trả được: %s."
            .formatted(MediaType.toString(ex.getSupportedMediaTypes()));

    log.warn(
        "Not acceptable at {}: Accept={}", request.getRequestURI(), request.getHeader("Accept"));

    ProblemDetail body =
        problemFactory.from(ErrorCode.NOT_ACCEPTABLE, HttpStatus.NOT_ACCEPTABLE, detail, request);
    return ResponseEntity.status(HttpStatus.NOT_ACCEPTABLE).body(body);
  }

  /**
   * Body gửi bằng {@code Content-Type} mà endpoint không đọc được. Hay gặp nhất: {@code curl -d
   * '{...}'} không kèm {@code -H 'Content-Type: application/json'} — curl gửi {@code
   * application/x-www-form-urlencoded}.
   *
   * <p>415 (RFC 9110 §15.5.16) kèm header {@code Accept} liệt kê kiểu đọc được — lấy từ {@link
   * HttpMediaTypeNotSupportedException#getHeaders()}, đúng header Spring tự đặt khi không có
   * handler riêng. Thiếu handler này thì exception rơi xuống catch-all: 500 kèm log ERROR. {@code
   * getContentType()} là {@code null} khi header {@code Content-Type} không parse được.
   */
  @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
  public ResponseEntity<ProblemDetail> handleMediaTypeNotSupported(
      HttpMediaTypeNotSupportedException ex, HttpServletRequest request) {
    String received =
        ex.getContentType() == null
            ? "Content-Type không hợp lệ."
            : "Content-Type '%s' không đọc được.".formatted(ex.getContentType());
    String detail =
        "%s Gửi body dạng: %s."
            .formatted(received, MediaType.toString(ex.getSupportedMediaTypes()));

    log.warn("Unsupported media type at {}: {}", request.getRequestURI(), detail);

    ProblemDetail body =
        problemFactory.from(
            ErrorCode.UNSUPPORTED_MEDIA_TYPE, HttpStatus.UNSUPPORTED_MEDIA_TYPE, detail, request);
    return ResponseEntity.status(HttpStatus.UNSUPPORTED_MEDIA_TYPE)
        .headers(ex.getHeaders())
        .body(body);
  }

  /**
   * Path không match handler nào. - Spring 6.1+: throw NoResourceFoundException (khi
   * add-mappings=false). - Spring < 6.1 hoặc throw-exception-if-no-handler-found=true: throw
   * NoHandlerFoundException. Bắt cả hai để tương thích mọi cấu hình.
   */
  @ExceptionHandler({NoResourceFoundException.class, NoHandlerFoundException.class})
  public ResponseEntity<ProblemDetail> handleNoResource(Exception ex, HttpServletRequest request) {
    log.warn("No handler at {}: {}", request.getRequestURI(), ex.getMessage());
    ProblemDetail body =
        problemFactory.from(
            ErrorCode.RESOURCE_NOT_FOUND,
            HttpStatus.NOT_FOUND,
            "No resource at %s.".formatted(request.getRequestURI()),
            request);
    return ResponseEntity.status(HttpStatus.NOT_FOUND).body(body);
  }

  /**
   * File tải lên trên {@code spring.servlet.multipart.max-file-size}, hay request trên {@code
   * max-request-size} (API Contract "Ảnh" của docs/specs/PCAR-52/plan.md). Spring đọc multipart
   * trước khi chọn controller, nên lỗi tới đây mà không qua controller nào; {@code
   * server.tomcat.max-swallow-size} để client nhận được response thay vì kết nối bị cắt.
   */
  @ExceptionHandler(MaxUploadSizeExceededException.class)
  public ResponseEntity<ProblemDetail> handleMaxUploadSize(
      MaxUploadSizeExceededException ex, HttpServletRequest request) {
    log.warn("Upload over the size limit at {}: {}", request.getRequestURI(), rootMessage(ex));
    ProblemDetail body =
        problemFactory.from(
            ErrorCode.IMAGE_TOO_LARGE,
            HttpStatus.CONTENT_TOO_LARGE,
            "The file is over 10 MB.",
            request);
    return ResponseEntity.status(HttpStatus.CONTENT_TOO_LARGE).body(body);
  }

  /**
   * Request multipart thiếu một phần bắt buộc, như {@code file} của API tải ảnh lên. Lớp này không
   * kế thừa {@link MissingRequestValueException}: thiếu handler thì nó thành 500.
   */
  @ExceptionHandler(MissingServletRequestPartException.class)
  public ResponseEntity<ProblemDetail> handleMissingPart(
      MissingServletRequestPartException ex, HttpServletRequest request) {
    log.warn("Missing request part '{}' at {}", ex.getRequestPartName(), request.getRequestURI());
    return validationFailed(
        List.of(validationError(ex.getRequestPartName(), null, "is required")), request);
  }

  /**
   * Body {@code multipart/form-data} không đọc được, như thiếu boundary hay bị cắt giữa chừng: lỗi
   * của client, 400. Spring bọc mọi lỗi khi đọc multipart vào cùng một {@link MultipartException},
   * kể cả lỗi của server như thư mục tạm của upload không còn hay đĩa đầy: các lỗi đó là 500, log
   * ERROR, như mọi lỗi của server. {@link MaxUploadSizeExceededException} có handler riêng ở trên.
   */
  @ExceptionHandler(MultipartException.class)
  public ResponseEntity<ProblemDetail> handleMultipart(
      MultipartException ex, HttpServletRequest request) {
    if (!isUnreadableBody(ex)) {
      return handleAny(ex, request);
    }
    log.warn("Unreadable multipart body at {}: {}", request.getRequestURI(), rootMessage(ex));
    ProblemDetail body =
        problemFactory.from(
            ErrorCode.MALFORMED_REQUEST,
            HttpStatus.BAD_REQUEST,
            "The multipart/form-data body could not be read.",
            request);
    return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
  }

  // =================================================================
  // 3. JPA / Hibernate exceptions
  // =================================================================

  /**
   * Optimistic lock conflict — entity đã được sửa bởi transaction khác. Map → 409. (Đã promised ở
   * folder 05 — giờ thực hiện.)
   */
  @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
  public ResponseEntity<ProblemDetail> handleOptimisticLock(
      ObjectOptimisticLockingFailureException ex, HttpServletRequest request) {
    log.warn(
        "Optimistic lock conflict at {}: entity={} id={}",
        request.getRequestURI(),
        ex.getPersistentClassName(),
        ex.getIdentifier());
    ProblemDetail body =
        problemFactory.from(
            ErrorCode.OPTIMISTIC_LOCK_CONFLICT,
            HttpStatus.CONFLICT,
            "Resource was modified by another transaction. " + "Please reload and retry.",
            request);
    return ResponseEntity.status(HttpStatus.CONFLICT).body(body);
  }

  /**
   * Deadlock (40P01) hoặc serialization failure (40001) — Postgres huỷ transaction để phá vòng đợi.
   *
   * <p>Không có handler thì rơi vào catch-all và client nhận <b>500</b>, tức là API nói "lỗi
   * server" cho một tình huống mà request hoàn toàn hợp lệ và <em>gửi lại là xong</em>.
   *
   * <p>Bắt ở {@link ConcurrencyFailureException} (cha của {@code CannotAcquireLockException},
   * {@code DeadlockLoserDataAccessException}, {@code PessimisticLockingFailureException}) thay vì
   * từng lớp con. {@code ObjectOptimisticLockingFailureException} cũng là con của nó nhưng có
   * handler riêng ở trên — Spring chọn handler khớp gần nhất trong cây thừa kế nên không đụng nhau.
   *
   * <p>409 chứ không 503: tài nguyên đang tranh chấp, không phải service quá tải.
   */
  @ExceptionHandler(ConcurrencyFailureException.class)
  public ResponseEntity<ProblemDetail> handleConcurrencyFailure(
      ConcurrencyFailureException ex, HttpServletRequest request) {
    log.warn("Concurrency failure at {}: {}", request.getRequestURI(), rootMessage(ex), ex);
    ProblemDetail body =
        problemFactory.from(
            ErrorCode.CONCURRENT_UPDATE_CONFLICT,
            HttpStatus.CONFLICT,
            "Request conflicted with a concurrent transaction. Please retry.",
            request);
    return ResponseEntity.status(HttpStatus.CONFLICT).body(body);
  }

  /**
   * UNIQUE constraint violation, FK violation, NOT NULL violation, ... Thử detect cụ thể (UNIQUE →
   * 409, others → 409 generic).
   *
   * <p>KHÔNG echo ex.getMessage() — Postgres error message chứa SQL fragment + tên constraint
   * internal.
   *
   * <p>Bảng nhận diện tách theo feature ({@link #RESOLVERS}) thay vì một chuỗi if/else dài thêm
   * theo mỗi feature mới. Tên constraint không trùng nhau giữa các feature nên thứ tự gọi không ảnh
   * hưởng kết quả.
   *
   * <p>Resolver chỉ nhìn DÒNG ĐẦU của message — nơi Postgres đặt tên constraint hoặc mã lỗi do
   * trigger raise. Các dòng sau ({@code Detail: Failing row contains (...)}, {@code Where: JSON
   * data, line 1: ...}) chép lại DỮ LIỆU của request: so khớp trên đó thì chữ trong một payload bị
   * nhận thành tên lỗi. Log vẫn ghi đủ.
   */
  @ExceptionHandler(DataIntegrityViolationException.class)
  public ResponseEntity<ProblemDetail> handleDataIntegrity(
      DataIntegrityViolationException ex, HttpServletRequest request) {
    String rootMsg = rootMessage(ex).toLowerCase(Locale.ROOT);
    String primaryLine = rootMsg.lines().findFirst().orElse("");

    ConstraintMapping mapping =
        RESOLVERS.stream()
            .map(resolver -> resolver.apply(primaryLine))
            .filter(Objects::nonNull)
            .findFirst()
            .orElse(UNRECOGNISED_CONSTRAINT);

    // Status lấy từ ErrorCode: VALIDATION_FAILED → 400, còn lại → 409.
    HttpStatus status = mapping.code().defaultStatus();

    log.warn(
        "Data integrity violation at {}: code={} root={}",
        request.getRequestURI(),
        mapping.code(),
        rootMsg);

    ProblemDetail body = problemFactory.from(mapping.code(), status, mapping.detail(), request);
    return ResponseEntity.status(status).body(body);
  }

  /** Constraint nhận diện được → mã lỗi + câu giải thích cho client. */
  private record ConstraintMapping(ErrorCode code, String detail) {}

  private static final ConstraintMapping UNRECOGNISED_CONSTRAINT =
      new ConstraintMapping(ErrorCode.DATA_INTEGRITY_VIOLATION, "Data integrity violation.");

  /** Thêm feature mới: viết một resolver rồi thêm một dòng vào đây. */
  private static final List<Function<String, ConstraintMapping>> RESOLVERS =
      List.of(GlobalExceptionHandler::resolveRequestCharacter);

  /**
   * Ký tự NUL (mã 0) trong dữ liệu request — không thuộc feature nào.
   *
   * <p>JSON hợp lệ được phép chứa NUL trong chuỗi (escape u0000) và Jackson đọc qua bình thường,
   * nhưng PostgreSQL không lưu được ký tự này: cột văn bản báo {@code invalid byte sequence for
   * encoding "UTF8": 0x00} (22021), cột {@code jsonb} báo {@code unsupported Unicode escape
   * sequence} (22P05). Cả hai là lỗi của dữ liệu client gửi → 400, không phải 409 chung chung.
   */
  private static ConstraintMapping resolveRequestCharacter(String rootMsg) {
    if (rootMsg.contains("invalid byte sequence for encoding")
        || rootMsg.contains("unsupported unicode escape sequence")) {
      return new ConstraintMapping(
          ErrorCode.VALIDATION_FAILED,
          "Dữ liệu gửi lên chứa ký tự NUL (mã 0) — PostgreSQL không lưu được ký tự này.");
    }
    return null;
  }

  // =================================================================
  // 4. Catch-all
  // =================================================================

  /**
   * Mọi exception khác — coi là bug app, trả 500 generic không leak. LUÔN log full stacktrace +
   * correlation-id để team tìm log.
   */
  @ExceptionHandler(Exception.class)
  public ResponseEntity<ProblemDetail> handleAny(Exception ex, HttpServletRequest request) {
    log.error("Unhandled exception at {}", request.getRequestURI(), ex);
    ProblemDetail body =
        problemFactory.from(
            ErrorCode.INTERNAL_ERROR,
            HttpStatus.INTERNAL_SERVER_ERROR,
            "An unexpected error occurred. Please contact support with the correlationId.",
            request);
    return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(body);
  }

  // =================================================================
  // Helpers
  // =================================================================

  /**
   * Lỗi đọc multipart do body của client: Tomcat ném {@link FileUploadException} khi body sai dạng,
   * như thiếu boundary hay quá số phần, và {@link MalformedStreamException} khi body dừng giữa
   * chừng; {@link ClientAbortException} khi client ngắt kết nối. {@link IOFileUploadException} chỉ
   * bọc một {@code IOException} khi đọc hay ghi phần, như đĩa đầy: nó là lỗi của client chỉ khi
   * nguyên nhân bên trong là lỗi của client.
   */
  private static boolean isUnreadableBody(Throwable ex) {
    for (Throwable cur = ex; cur != null && cur.getCause() != cur; cur = cur.getCause()) {
      if (cur instanceof MalformedStreamException || cur instanceof ClientAbortException) {
        return true;
      }
      if (cur instanceof FileUploadException && !(cur instanceof IOFileUploadException)) {
        return true;
      }
    }
    return false;
  }

  /** Tìm message của root cause — dùng cho LOG (không echo client). */
  private static String rootMessage(Throwable t) {
    Throwable cur = t;
    while (cur.getCause() != null && cur.getCause() != cur) {
      cur = cur.getCause();
    }
    return cur.getMessage() != null ? cur.getMessage() : cur.getClass().getSimpleName();
  }
}
