from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('movies', '0037_movie_actor_like')]

    operations = [
        migrations.RenameModel(old_name='MovieActorLike', new_name='MoviePersonLike'),
        migrations.RemoveConstraint(model_name='moviepersonlike', name='unique_movie_actor_like'),
        migrations.AddField(
            model_name='moviepersonlike',
            name='role',
            field=models.CharField(max_length=20, choices=[('actor', 'Actor'), ('director', 'Director')], default='actor'),
            preserve_default=False,
        ),
        migrations.AddConstraint(
            model_name='moviepersonlike',
            constraint=models.UniqueConstraint(fields=('user', 'movie', 'person', 'role'), name='unique_movie_person_like'),
        ),
        migrations.AlterField(
            model_name='movielog',
            name='action_type',
            field=models.CharField(max_length=30, choices=[
                ('score', 'Score changed'), ('review', 'Review changed'), ('status', 'Status changed'),
                ('spent_time', 'Spent time changed'), ('actor_like', 'Actor performance like changed'),
                ('director_like', 'Direction like changed'),
            ]),
        ),
    ]
