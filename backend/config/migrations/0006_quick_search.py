from django.db import migrations


# pg_trgm ignores non-ASCII letters under LC_CTYPE=C, even with an explicit
# collation. Encode each Russian letter with a marker and a unique ASCII code.
CREATE_KEY = r"""
CREATE OR REPLACE FUNCTION quick_search_text(value text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
RETURN trim(regexp_replace(
    replace(lower(value COLLATE "und-x-icu"), 'ё', 'е'),
    '[^[:alnum:]]+', ' ', 'g'
)) COLLATE "C";

CREATE OR REPLACE FUNCTION quick_search_key(value text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
RETURN translate(
    regexp_replace(quick_search_text(value) COLLATE "C", '([а-я])', '0\1', 'g'),
    'абвгдежзийклмнопрстуфхцчшщъыьэюя',
    'abcdefghijklmnopqrstuvwxyz123456'
) COLLATE "C";
"""

INDEX_FIELDS = {
    'movies_movie': ('tmdb_name', 'tmdb_original_name', 'tmdb_name_en'),
    'shows_show': ('tmdb_name', 'tmdb_original_name', 'tmdb_name_en'),
    'games_game': ('igdb_name', 'igdb_slug', 'rawg_slug', 'hltb_name'),
    'people_person': ('name', 'tmdb_also_known_as'),
}


class Migration(migrations.Migration):
    atomic = False
    dependencies = [
        ('config', '0005_sync_tracked_person_credits_task'),
        ('games', '0075_game_igdb_pegi_rating'),
        ('movies', '0036_movie_tmdb_age_rating'),
        ('shows', '0047_full_season_episode_cast'),
        ('people', '0012_person_credits'),
    ]

    operations = [
        migrations.RunSQL(
            CREATE_KEY,
            'DROP FUNCTION quick_search_key(text); DROP FUNCTION quick_search_text(text)',
        ),
        *[
            migrations.RunSQL(
                f'CREATE INDEX CONCURRENTLY IF NOT EXISTS {table}_{field}_search_idx '
                f'ON {table} USING gin (quick_search_key({field}::text) gin_trgm_ops)',
                f'DROP INDEX CONCURRENTLY IF EXISTS {table}_{field}_search_idx',
            )
            for table, fields in INDEX_FIELDS.items()
            for field in fields
        ],
    ]
