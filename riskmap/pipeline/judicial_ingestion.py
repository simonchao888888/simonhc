"""司法資料（裁判書、法拍公告）連接器：尚未啟用。
司法院資料開放平台與裁判書系統的使用條款、API 帳號與再發布範圍需要先確認（見 BLOCKERS.md）；
在確認前不抓取、不公開，回傳空集合並在 coverage_report 標示狀態。"""
STATUS = dict(source='judicial', enabled=False, reason='待確認司法院資料開放平台授權條款、API 帳號與可再發布範圍；裁判書中的地址已遮蔽，不能用來還原私人位置')
def fetch(*_, **__): return []
