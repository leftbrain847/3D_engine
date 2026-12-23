"""Goods set down on the market pavement: open sacks, clay pots on straw, buckets of cut flowers and a coop with two
hens. The shapes live with their neighbours in market.py and market_street.py; this set has its own texture sheet."""
from items.market import sacks_of_beans, clay_pottery
from items.market_street import flower_buckets, chicken_coop


ITEMS = {
    'sacks_of_beans': dict(build=sacks_of_beans, rays=True, tris=4900, density=1.2, label='Sacks of dry goods', spots=[dict(verb='take', at=[0, 0, .65], face=180)]),
    'clay_pottery': dict(build=clay_pottery, rays=True, tris=4900, density=1.2, label='Clay pots on straw', solid=False),
    'flower_buckets': dict(build=flower_buckets, tris=7100, lod1=1190, lod2=600, hero=True, density=1.1, label='Flower buckets', spots=[dict(verb='take', at=[0, 0, .65], face=180)]),
    'chicken_coop': dict(build=chicken_coop, tris=7100, lod1=1190, lod2=600, hero=True, density=1.2, label='Chicken coop'),
}
