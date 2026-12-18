from django.contrib.postgres.search import TrigramSimilarity
from django.core.paginator import Paginator
from django.db import connection
from django.db.models import Case, Func, Q, TextField, Value, When
from django.db.models.functions import Cast, Greatest, Length, NullIf


MEDIA_NAMES = ('tmdb_name', 'tmdb_original_name', 'tmdb_name_en')
EN_KEYS = "qwertyuiop[]asdfghjkl;'zxcvbnm,."
RU_KEYS = 'йцукенгшщзхъфывапролджэячсмитьбю'
SWAP_LAYOUT = str.maketrans(EN_KEYS + RU_KEYS, RU_KEYS + EN_KEYS)


def _normalize(query):
    # Use the same functions as the functional GIN indexes.
    with connection.cursor() as cursor:
        cursor.execute('SELECT quick_search_text(%s), quick_search_key(%s)', [query, query])
        return cursor.fetchone()


def _matches(names, lookup, value):
    condition = Q()
    for name in names:
        condition |= Q(**{f'{name}__{lookup}': value})
    return condition


def _candidates(names, keys, text, key):
    # Use the longest token for the index scan, then verify every word
    # in the same title. Encoded digits alone can give false matches.
    words = text.split()
    token = max(key.split(), key=len)
    short = len(token) < 3
    if len(words) > 8 or short:
        words = [text]
        token = key
    # A short substring has no complete trigram, but a prefix is padded.
    lookup = 'startswith' if short else 'contains'
    candidates = Q()
    for name, encoded in zip(names, keys):
        match = Q(**{f'{encoded}__{lookup}': token})
        for word in words:
            match &= Q(**{f'{name}__{lookup}': word})
        candidates |= match
    return candidates


def search_catalog(queryset, query, fields, *, order_by=(), fuzzy=True):
    text, key = _normalize(query)
    if not text:
        return queryset.none()

    names = {}
    keys = {}
    for field in fields:
        value = Cast(field, TextField())
        names[f'text_{field}'] = Func(value, function='quick_search_text', output_field=TextField())
        keys[f'key_{field}'] = Func(value, function='quick_search_key', output_field=TextField())
    queryset = queryset.alias(**names, **keys)

    results = queryset.filter(_candidates(names, keys, text, key))
    if len(text) < 4 or results.exists():
        return _rank(results, names, text, order_by, fields[0])

    alternate = query.lower().translate(SWAP_LAYOUT)
    if alternate != query.lower():
        alt_text, alt_key = _normalize(alternate)
        if alt_text:
            corrected = queryset.filter(_candidates(names, keys, alt_text, alt_key))
            if corrected.exists():
                return _rank(corrected, names, alt_text, order_by, fields[0])

    if fuzzy and len(text) >= 5:
        return _similar_titles(queryset, keys, key)
    return queryset.none()


def _rank(results, names, text, order_by, primary_field):
    exact = _matches(names, 'exact', text)
    if text.isascii() and len(text) >= 3 and text != 'the':
        exact |= _matches(names, 'exact', 'the ' + text)
    return results.order_by(
        Case(
            When(exact, then=0),
            When(_matches(names, 'startswith', text), then=1),
            When(_matches(names, 'contains', ' ' + text), then=2),
            When(_matches(names, 'contains', text), then=3),
            default=4,
        ),
        *order_by,
        NullIf(Length(primary_field), Value(0)).asc(nulls_last=True),
        'pk',
    )


def _similar_titles(queryset, keys, key):
    return queryset.filter(_matches(keys, 'trigram_similar', key)).alias(
        relevance=Greatest(*(TrigramSimilarity(name, key) for name in keys)),
    ).filter(relevance__gte=0.45).order_by('-relevance', 'pk')


def search_titles(queryset, query, page, page_size, fields=MEDIA_NAMES):
    results = search_catalog(queryset, query, fields)
    # Navbar hints never need a total count.
    if str(page) == '1':
        return results[:page_size]
    return Paginator(results, page_size).get_page(page).object_list
