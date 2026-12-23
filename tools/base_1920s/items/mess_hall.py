"""The mess hall: the long trestle table and its bench, the serving counter and the tea urn (made in barracks.py)."""
from items.barracks import mess_table, mess_bench, serving_counter, tea_urn

ITEMS = {
    'mess_table': dict(build=mess_table, tris=1700, density=1.0, label='Mess table'),
    'mess_bench': dict(build=mess_bench, tris=1300, density=1.0, label='Mess bench', spots=[dict(verb='sit', at=[x, .46, 0], face=0) for x in (-.75, 0, .75)]),
    'serving_counter': dict(build=serving_counter, rays=True, tris=4000, density=.9, label='Serving counter', spots=[dict(verb='use', at=[0, 0, .75], face=180)]),
    'tea_urn': dict(build=tea_urn, tris=8800, hero=True, density=1.3, label='Tea urn', solid=False),
}
