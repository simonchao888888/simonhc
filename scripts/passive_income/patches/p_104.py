"""維護（2027-01-02 15:41）：租賃專法「最快 2026 年底前再送行政院」的時間點已過。12/31、1/1、1/2 都沒有查到送院的報導，9 頁改寫為已過時間點、尚未查到送出，仍未三讀。"""
from patches import p_100, p_101
D = '2027-01-02'

SOURCES = {}

_OLD = '最快 2026 年底前再送行政院'
_NEW = '當時說最快 2026 年底前再送行政院，但到 2027/1/2 本站沒有查到已送出的報導'
_V = '7 月版草案因司法院對強制執行有不同意見，條文改走不動產糾紛調處；12/21 報導說草案在內政部簽辦、最快 2026 年底前再送行政院，到 2027/1/2 本站沒有查到已送出的報導，仍未三讀'
_S = 'p100-udn-rental-act-1221'
_N = '租賃專法「最快 2026 年底前再送行政院」已過時間點：到 2027/1/2 沒有查到送院報導，改寫為尚未查到送出；仍未三讀，不能當成已上路'


def _law(k):
    src = p_101.PATCH.get(k, {}).get('set', {}).get('law') or p_100._LAW[k]
    assert src.count(_OLD) == 1, k
    return src.replace(_OLD, _NEW)


PATCH = {}
for k in p_100._LAW:
    PATCH[k] = dict(set=dict(law=_law(k)), facts=[('租賃專法修法' if k == 'whole-unit-rental' else '租賃專法修法進度', _V, _S, '2026-12-21')], note=_N)
for k in ('suite-subletting', 'sublease-master', 'room-rental'):
    PATCH[k] = dict(facts=[('租賃專法修法進度', _V + '；三年租期保障與續約漲幅限制未納入 7 月版', _S, '2026-12-21')], note=_N)
