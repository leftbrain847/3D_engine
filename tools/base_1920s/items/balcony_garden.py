"""The balcony's other half: planted urn, garden bench, wall lantern and louvred shutters."""
from items.balcony import stone_urn, garden_bench, wall_lantern, large_shutters

ITEMS = {
    'stone_urn': dict(build=stone_urn, label='Stone urn with geranium', tris=4900, density=1.2),
    'garden_bench': dict(build=garden_bench, label='Garden bench', tris=4900, density=1.0, spots=[dict(verb='sit', at=[-.4, .45, 0], face=0), dict(verb='sit', at=[.4, .45, 0], face=0)]),
    'wall_lantern': dict(build=wall_lantern, label='Wall lantern', tris=2400, density=1.3, solid=False),
    'large_shutters': dict(build=large_shutters, label='Louvred shutters', tris=2800, density=.9, solid=False),
}
