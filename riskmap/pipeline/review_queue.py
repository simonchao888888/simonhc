"""未通過檢查或新進的候選事件寫入審核佇列（不公開）。"""
from .common import DATA, dump, now_iso
def write(items):
    dump(DATA / 'review_queue.json', dict(generated_at=now_iso(), count=len(items), items=items))
