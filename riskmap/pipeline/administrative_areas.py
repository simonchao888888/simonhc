"""22 縣市、368 鄉鎮市區索引（內政部國土測繪中心界線圖資的代碼與名稱）。"""
from .common import DATA, load, tw
SLUG = {'台北市':'taipei','新北市':'new-taipei','桃園市':'taoyuan','台中市':'taichung','台南市':'tainan','高雄市':'kaohsiung',
 '基隆市':'keelung','新竹市':'hsinchu-city','新竹縣':'hsinchu-county','苗栗縣':'miaoli','彰化縣':'changhua','南投縣':'nantou',
 '雲林縣':'yunlin','嘉義市':'chiayi-city','嘉義縣':'chiayi-county','屏東縣':'pingtung','宜蘭縣':'yilan','花蓮縣':'hualien',
 '台東縣':'taitung','澎湖縣':'penghu','金門縣':'kinmen','連江縣':'lienchiang'}
ORDER = list(SLUG)
def build():
    c = list(load(DATA/'geo/counties.topo.json')['objects'].values())[0]['geometries']
    t = list(load(DATA/'geo/towns.topo.json')['objects'].values())[0]['geometries']
    counties = {}
    for g in c:
        p = g['properties']; n = tw(p['COUNTYNAME'])
        counties[n] = dict(code=p['COUNTYCODE'], name=n, en=p['COUNTYENG'], slug=SLUG[n], towns=[])
    towns = {}
    for g in t:
        p = g['properties']; cn = tw(p['COUNTYNAME']); n = tw(p['TOWNNAME'])
        rec = dict(code=p['TOWNCODE'], name=n, en=p['TOWNENG'], city=cn, city_code=p['COUNTYCODE'])
        towns[(cn, n)] = rec; counties[cn]['towns'].append(p['TOWNCODE'])
    assert len(counties) == 22 and len(towns) == 368, (len(counties), len(towns))
    return counties, towns
