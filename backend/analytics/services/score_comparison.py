from games.models import UserGame
from movies.models import UserMovie
from shows.models import UserShow
from utils.functions import resolve_display_name


def get_score_comparison(user):
    games = (
        UserGame.objects.filter(user=user, score__gt=0, game__igdb_rating__gt=0, game__igdb_rating__lte=100)
        .exclude(status=UserGame.STATUS_NOT_PLAYED).exclude(game__igdb_slug='')
        .values_list('score', 'game__igdb_slug', 'game__igdb_rating', 'game__igdb_name', 'game__hltb_name')
    )
    # Only use audience votes here. IGDB's aggregated critic rating is a different population.
    results = [
        {
            'type': 'game', 'id': slug, 'title': name or hltb_name or slug,
            'score': score, 'public_score': round(rating / 10, 2),
        }
        for score, slug, rating, name, hltb_name in games
    ]
    for model, relation in ((UserMovie, 'movie'), (UserShow, 'show')):
        rows = (
            model.objects.filter(user=user, score__gt=0, **{f'{relation}__tmdb_score__range': (1, 100)})
            .exclude(status=model.STATUS_NOT_WATCHED)
            .values_list(
                'score', f'{relation}__tmdb_id', f'{relation}__tmdb_score',
                f'{relation}__tmdb_name', f'{relation}__tmdb_original_name',
                f'{relation}__tmdb_name_en', f'{relation}__tmdb_original_language',
            )
        )
        results.extend(
            {
                'type': relation, 'id': tmdb_id, 'title': resolve_display_name(*names) or 'Без названия',
                'score': score, 'public_score': rating / 10,
            }
            for score, tmdb_id, rating, *names in rows
        )
    return results
