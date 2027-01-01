from django.db.models import Max


def plan_entry_dates(planned, log_model, media, user):
    # Edits also change updated_at. Only entering plans again restarts the clock.
    going = planned.model.STATUS_GOING
    transitions = log_model.objects.filter(
        user=user,
        action_type=log_model.ACTION_TYPE_STATUS,
        action_result__in=(going, dict(planned.model.STATUS_CHOICES)[going]),
    ).values(f'{media}_id').annotate(entered=Max('created'))
    return {row[f'{media}_id']: row['entered'] for row in transitions}
