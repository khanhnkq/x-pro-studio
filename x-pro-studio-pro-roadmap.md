# X-Pro Studio Pro — All-in-One Roadmap

## Mục tiêu

Biến X-Pro Studio thành extension local-first/BYOK thay thế các nhóm công cụ trả phí về AI writing, engagement, analytics, bookmark và content workflow; giao diện hòa vào X, không bot hóa like/follow/reply/DM và không tự đăng nếu chưa có xác nhận hoặc API chính thức.

## Hiện trạng v1.2

- [x] Popup native X, Gemini BYOK, bộ tone và icon extension 16/48/128 px.
- [x] AI Reply chèn trực tiếp vào React composer, chống lặp nội dung và giới hạn độ dài.
- [ ] Focus Mode, Best Tweets và Tweet Exporter đã qua automated/visual verification; còn test tay đầy đủ trên X trước khi đạt production-ready.
- [x] Service worker, message bus, storage schema v2, feature registry và một DOM observer dùng chung.
- [ ] Cần harden selector, error state, test DOM và permission trước khi phát hành Store.

## Roadmap

- [x] **1. Core Platform (v1.2):** thêm service worker, message bus, feature registry, storage schema/migration và DOM adapter tập trung thay vì mỗi module tự quan sát toàn trang. → Verified: bật/tắt feature không reload, migration giữ nguyên cấu hình v1.1 và toàn runtime chỉ tạo một mutation observer.
- [ ] **2. Existing Features Stabilization (v1.2.1):** hoàn thiện Focus Mode, thay dữ liệu giả của Best Tweets bằng metrics thật, nâng Tweet Exporter thành preview + template + PNG 4K và chuẩn hóa UI/UX native X. → Plan chi tiết: [existing-features-stabilization.md](existing-features-stabilization.md).
- [ ] **3. AI Copilot Pro (v1.3):** hỗ trợ context thread/quote/top replies, 3 biến thể, rewrite/shorten/expand/translate, voice profile, banned phrases, language/length controls, provider adapter Gemini/OpenAI/Claude BYOK và usage guard. → Verify: fixture cho reply/modal/quote/DM, không lặp, không vượt giới hạn và luôn yêu cầu người dùng bấm đăng.
- [ ] **4. Bookmark Knowledge Base (v1.4):** lưu bài/thread nhìn thấy vào IndexedDB, full-text search, tag/folder/note, chống trùng, lưu snapshot khi bài bị xoá và export Markdown/JSON/CSV/Obsidian. → Verify: import 1.000 mục, tìm kiếm <100 ms, export/import round-trip không mất dữ liệu.
- [ ] **5. Engagement Workspace (v1.5):** side panel cho watched users/keywords/lists, shortlist bài đáng reply, trạng thái đã đọc/đã reply, daily goal và reply queue thủ công. → Verify: Discover → Shortlist → Draft → Open on X hoạt động; không có auto-like/follow/reply hoặc thao tác nền.
- [ ] **6. Content Studio (v1.6):** drafts, templates/hooks, thread composer + preview, media checklist, content calendar và Chrome reminder; scheduling thật chỉ bật qua official X API do người dùng cấu hình. → Verify: khôi phục draft sau restart, alarm đúng giờ và không tự post khi thiếu API/confirm.
- [ ] **7. Local Analytics (v1.7):** snapshot metrics đang hiển thị, top posts/replies, follower trend, engagement rate, best-time heatmap và export CSV; ghi rõ dữ liệu là quan sát cục bộ, không giả định đủ như X API. → Verify: metric parser có fixture, dashboard lọc 7/30/90 ngày và số liệu export khớp UI.
- [ ] **8. Native UX & Personalization (v1.8):** side panel/command palette thống nhất, Light/Dim/Dark, Việt/Anh, keyboard shortcuts, context menu, notification và permission-on-demand. → Verify: WCAG keyboard/focus, theme theo X, không che toolbar/composer ở các breakpoint.
- [ ] **9. Release Hardening (v2.0):** selector fallback + remote-safe config, request timeout/retry/rate limit, CSP/sanitization, secret redaction, session-only key option, telemetry opt-in, unit/DOM/E2E CI, privacy policy và Chrome Web Store package. → Verify: toàn bộ test pass, permission audit tối thiểu, không log API key, extension chạy ổn trên x.com/twitter.com và publishable zip được tạo.

## Thứ tự ưu tiên

Critical path: **Core Platform → Existing Features Stabilization → AI Copilot → Knowledge Base → Engagement Workspace**. Không bắt đầu AI Copilot cho tới khi ba feature prototype đạt tiêu chí v1.2.1; Native UX và Release Hardening là cổng bắt buộc trước v2.0.

## Done When

- [ ] Một extension đáp ứng trọn workflow **Discover → Save → Draft → Reply/Publish → Measure** mà không cần tài khoản X-Pro Studio hay phí thuê bao.
- [ ] Dữ liệu và API key ở local mặc định; mọi network call minh bạch, mọi hành động làm thay đổi tài khoản đều do người dùng xác nhận.
- [ ] Không feature nào phụ thuộc selector rải rác, không chèn UI trùng và không làm hỏng composer native của X.

## Không nằm trong lõi

Auto-DM, mass follow/unfollow, auto-like/reply, cookie/session scraping, né rate limit và cloud team collaboration; các tính năng này tăng rủi ro tài khoản, quyền riêng tư hoặc cần backend vận hành.
