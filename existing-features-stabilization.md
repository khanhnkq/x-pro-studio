# Existing Features Stabilization v1.2.1

## Goal

Đưa Focus Mode, Best Tweets và Tweet PNG Exporter từ prototype thành feature dùng ổn trên X thật, có dữ liệu chính xác, UI native và test chống regression.

## Tasks

- [ ] **Focus Mode — code & automated verification complete, chờ test tay trên X:** selector dùng adapter/fallback, nhận diện promoted đa ngôn ngữ, sidebar/view count theo cấu trúc ổn định và cleanup ngay khi tắt. → Verified: 7 focus tests + fixture Home/Profile/Search ở Light/Dim/Dark; còn test tay trên x.com trước khi đánh dấu hoàn thành.
- [ ] **Best Tweets data — code & automated verification complete, chờ test tay trên X:** đã bỏ dữ liệu ngẫu nhiên; parse reply/repost/like/bookmark/view đang hiển thị (gồm số compact/localized), chuẩn hóa URL/timestamp, loại promoted/duplicate và xếp hạng bằng scoring xác định. → Verified: parser/ranking regression tests + fixture profile cho đúng thứ hạng và chỉ dùng bài đang tải trong DOM.
- [ ] **Best Tweets UX — code & automated/visual verification complete, chờ test tay trên X:** timeline rows native thay card dashboard, font Chirp cô lập khỏi CSS của X, icon metrics, loading/empty/error, keyboard focus/Escape, responsive và theme light/dim/dark; toàn bộ nội dung tweet render bằng DOM API. → Verified: 11 Best Tweets tests + fixture screenshot dark theme.
- [ ] **Tweet Export pipeline — code & automated/visual verification complete, chờ test tay trên X:** tự mở `Hiển thị thêm / Show more` trước khi trích xuất toàn bộ nội dung; lấy author/avatar/text/date/status URL/quote/metrics cùng tối đa 4 ảnh/video poster đúng thứ tự; gallery giữ nguyên tỉ lệ từng media thay vì crop `cover`; render canvas bằng `toBlob`, fit text theo grapheme Unicode và tự mở rộng chiều cao canvas/card cho bài dài để không cắt hoặc bỏ nội dung. → Verified: pipeline tests + Chrome fixture có avatar, media ngang/dọc, quote, Unicode và metrics.
- [ ] **Tweet Export UX — code & automated/visual verification complete, chờ test tay trên X:** modal preview native X, bố cục Classic/Minimal, nền Midnight/Graphite/Paper, tỉ lệ 16:9/1:1/4:5 với composition riêng, trạng thái preview/render/download/error, Hủy/Escape/focus trap và camera chiếm đúng native action slot. → Verified: tổng 8 exporter tests + Chrome screenshots wide/portrait; preset preview và file tải dùng chung renderer.
- [ ] **Verification cuối:** thêm unit tests cho parser/scoring/wrapping, DOM fixtures cho ba feature và checklist test tay trên x.com Home/Profile/Search/Detail. → Verify: toàn bộ test cũ + mới pass và không còn dữ liệu giả hoặc claim 4K sai thực tế.

## Done When

- [ ] Ba toggle hoạt động tức thời, không cần reload và không để lại UI/style sau khi tắt.
- [x] Best Tweets chỉ hiển thị metrics thu thập được, có link nguồn và không dùng dữ liệu ước lượng/ngẫu nhiên.
- [x] Exporter tạo PNG 4K có preview, giữ đúng nội dung và báo lỗi rõ ràng khi thiếu dữ liệu/media.
