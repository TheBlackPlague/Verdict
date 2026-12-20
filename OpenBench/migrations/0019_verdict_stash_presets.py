# Verdict: OpenBench's 0020 wipes every EngineConfig's presets, since OpenBench's
# presets used to be hand written json. Verdict's presets are curated, so copy
# them aside before 0020 runs. 0024_verdict_convert_presets restores them in the
# format that OpenBench now uses, and removes the copy.
#
# This keeps OpenBench's own migrations unmodified, so later syncs merge cleanly.

from django.db import migrations, models


def stash_presets(apps, schema_editor):
    EngineConfig = apps.get_model('OpenBench', 'EngineConfig')
    configs = EngineConfig.objects.using(schema_editor.connection.alias)
    configs.update(verdict_presets=models.F('presets'))


def restore_presets(apps, schema_editor):
    EngineConfig = apps.get_model('OpenBench', 'EngineConfig')
    configs = EngineConfig.objects.using(schema_editor.connection.alias)
    configs.filter(verdict_presets__isnull=False).update(presets=models.F('verdict_presets'))


class Migration(migrations.Migration):

    dependencies = [
        ('OpenBench', '0017_import_verdict_config'),
        ('OpenBench', '0019_test_isa_uarch_regex'),
    ]

    run_before = [
        ('OpenBench', '0020_wipe_engine_presets'),
    ]

    operations = [
        migrations.AddField(
            model_name='engineconfig',
            name='verdict_presets',
            field=models.JSONField(blank=True, null=True),
        ),
        migrations.RunPython(stash_presets, restore_presets),
    ]
