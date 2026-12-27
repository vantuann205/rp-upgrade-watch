# Checklist nâng cấp Smartnode (Song ngữ VI / EN)

> Tài liệu này được phát hành theo giấy phép **CC BY 4.0**.  
> RP Upgrade Watch chỉ chạy trên trình duyệt, **không thể** thực thi lệnh CLI hay đọc node trực tiếp. Luôn đối chiếu lại câu lệnh mới nhất tại [docs.rocketpool.net](https://docs.rocketpool.net/node-staking/updates).

## Trước khi nâng cấp / Before upgrading
- [ ] Mở **RP Upgrade Watch** (`https://rpwatch.esvn.tech`), chọn đúng phiên bản hiện tại và phiên bản đích cho `rocket-pool/smartnode` + EL + CL.
- [ ] Đọc kỹ tất cả release notes được gắn nhãn `SECURITY`, `BREAKING`, `REQUIRED`, `HARD FORK`, `DEPRECATED` hoặc `DATABASE`.
- [ ] Kiểm tra dung lượng ổ cứng, RAM và trạng thái backup theo [Maintenance Overview](https://docs.rocketpool.net/node-staking/maintenance/overview).
- [ ] Ghi lại phiên bản hiện tại trên máy chủ node: `rocketpool service version`.
- [ ] Đảm bảo bảo mật SSH / firewall theo [Securing Your Node](https://docs.rocketpool.net/node-staking/securing-your-node).

## Thực hiện & Xác nhận / Upgrading & verifying
- [ ] Cập nhật hệ điều hành và thực hiện quy trình `rocketpool update` theo hướng dẫn chính thức [Checking for Updates](https://docs.rocketpool.net/node-staking/updates).
- [ ] Sau khi dịch vụ khởi động lại, xác nhận lại phiên bản bằng `rocketpool service version`.
- [ ] Lưu snapshot cấu hình mới vào **Watchlist** hoặc xuất file `.md` / `.json` để lưu lịch sử nâng cấp.
