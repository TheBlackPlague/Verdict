# Verdict: restore the presets set aside by 0019_verdict_stash_presets, in the
# format of OpenBench/presets.py, then drop the copy.
#
# Verdict's presets had a "default" applied before every other preset, and
# both_* keys that set the dev_* and base_* fields together. OpenBench's presets
# are applied alone, so each one is expanded to hold every setting it applied.
# Each preset is global, and gets an index so the buttons keep a stable order,
# from the shortest time control up.

import re

from django.db import migrations

# Frozen copy of OpenBench.presets.PRESET_KEYS at the time of this migration
COMMON = [
    'dev_branch', 'dev_options', 'dev_time_control',
    'book_name', 'upload_pgns', 'priority', 'throughput', 'syzygy_wdl',
    'syzygy_adj', 'win_adj', 'draw_adj', 'isa_regex', 'uarch_regex', 'scale_method',
]

BASE = [ 'base_branch', 'base_options', 'base_time_control', 'workload_size' ]

KEYS = {
    'test_presets'    : COMMON + BASE + [ 'test_bounds', 'test_confidence', 'test_max_games' ],
    'tune_presets'    : COMMON + [
        'spsa_reporting_type', 'spsa_distribution_type', 'spsa_alpha',
        'spsa_gamma', 'spsa_A_ratio', 'spsa_iterations', 'spsa_pairs_per',
    ],
    'datagen_presets' : COMMON + BASE + [ 'datagen_custom_genfens', 'datagen_play_reverses', 'datagen_max_games' ],
}


def expand(settings, preset_type):

    # both_X becomes dev_X, and base_X for the types that have a base engine
    values = {}

    for key, value in settings.items():
        if key.startswith('both_'):
            for side in ('dev_', 'base_'):
                values.setdefault(side + key[len('both_'):], value)

    values.update(settings)

    return { k : str(v) for k, v in values.items() if k in KEYS[preset_type] }


def time_control_rank(name):

    # STC, MTC, LTC, VLTC, VVLTC, ... and then anything else
    match = re.match(r'^(V*)([SML])TC\b', name)
    if not match:
        return 99
    return { 'S' : 0, 'M' : 1, 'L' : 2 }[match.group(2)] + len(match.group(1))


def thread_count(name):
    match = re.search(r'\[(?:SMP )?(\d+)T\]$', name)
    return int(match.group(1)) if match else 1


def convert_group(group, preset_type):

    group   = dict(group or {})
    default = group.pop('default', {}) or {}

    # Only a default, with something in it: keep it as a preset of its own
    if not group and default:
        group = { 'Default' : {} }

    position = { name : index for index, name in enumerate(group) }
    names    = sorted(group, key=lambda x: (time_control_rank(x), thread_count(x), position[x]))
    result   = {}

    for index, name in enumerate(names):

        preset   = group[name] or {}
        settings = { **expand(default, preset_type), **expand(preset, preset_type) }

        # Presets are applied in no particular order, so they must not mix the
        # SPRT and Fixed Games modes. The preset's own choice wins over the default
        if preset_type == 'test_presets':
            if 'test_max_games' in preset and not ('test_bounds' in preset or 'test_confidence' in preset):
                settings.pop('test_bounds', None)
                settings.pop('test_confidence', None)
            elif 'test_max_games' in settings and 'test_bounds' in settings:
                settings.pop('test_max_games', None)

        # Matches OpenBench's 0022, which set every base_branch to master
        if preset_type != 'tune_presets':
            settings.setdefault('base_branch', 'master')

        result[name] = { **settings, 'index' : index }

    return result


def convert_presets(apps, schema_editor):

    EngineConfig = apps.get_model('OpenBench', 'EngineConfig')
    configs = EngineConfig.objects.using(schema_editor.connection.alias)

    for config in configs.filter(verdict_presets__isnull=False):
        config.presets = { x : convert_group(config.verdict_presets.get(x), x) for x in KEYS }
        config.save(update_fields=['presets'])


class Migration(migrations.Migration):

    dependencies = [
        ('OpenBench', '0019_verdict_stash_presets'),
        ('OpenBench', '0023_profile_superuser_from_user'),
    ]

    operations = [
        # The original presets are not kept. Reversing leaves the converted ones
        migrations.RunPython(convert_presets, migrations.RunPython.noop),
        migrations.RemoveField(
            model_name='engineconfig',
            name='verdict_presets',
        ),
    ]
