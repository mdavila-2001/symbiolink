from uuid import uuid4

import pytest
from django.db import ProgrammingError, connection, transaction

from media_assets.domain.exceptions import DuplicateMediaAssetException
from media_assets.domain.models.content_hash import ContentHash
from media_assets.domain.models.identifiers import AccountId, ProfileId
from media_assets.domain.models.media_asset import (
    AssetOwner,
    MediaAsset,
    MissingMediaAsset,
    StagedAsset,
)
from media_assets.infrastructure.adapters.django_media_asset_repository import (
    DjangoMediaAssetRepository,
)
from media_assets.infrastructure.persistence.models import MediaAssetModel

pytestmark = [pytest.mark.integration, pytest.mark.django_db]

HASH = ContentHash("c" * 64)


def _owner() -> AssetOwner:
    return AssetOwner(AccountId(uuid4()), ProfileId(uuid4()))


def _asset(owner: AssetOwner, content_hash: ContentHash = HASH) -> MediaAsset:
    return StagedAsset.create(owner, content_hash, "me.gif").stored(1234, "symbiolink-media")


def test_given_saved_asset_when_found_by_owner_and_hash_then_it_round_trips() -> None:
    repository, owner = DjangoMediaAssetRepository(), _owner()
    asset = _asset(owner)
    repository.save(asset)
    assert repository.find_by_hash(owner, HASH) == asset


def test_given_saved_asset_when_row_is_read_then_path_and_stored_type_follow_the_contract() -> None:
    repository, owner = DjangoMediaAssetRepository(), _owner()
    asset = _asset(owner)
    repository.save(asset)
    row = MediaAssetModel.objects.get(id=asset.id)
    assert row.public_url == f"/{owner.account_id}/{owner.profile_id}/{HASH.value}.webp"
    assert (row.mime_type, row.s3_key) == ("image/webp", asset.object_key)


def test_given_unknown_hash_when_found_then_special_case_is_returned_not_none() -> None:
    owner = _owner()
    assert DjangoMediaAssetRepository().find_by_hash(owner, HASH) == MissingMediaAsset(owner, HASH)


def test_given_same_image_in_two_profiles_of_one_account_when_saved_then_both_are_kept() -> None:
    repository, account = DjangoMediaAssetRepository(), AccountId(uuid4())
    first, second = AssetOwner(account, ProfileId(uuid4())), AssetOwner(account, ProfileId(uuid4()))
    repository.save(_asset(first))
    repository.save(_asset(second))
    assert repository.find_by_hash(first, HASH) != repository.find_by_hash(second, HASH)
    assert MediaAssetModel.objects.filter(account_id=account).count() == 2


def test_given_same_image_in_another_account_when_looked_up_then_it_is_never_returned() -> None:
    repository, mine = DjangoMediaAssetRepository(), _owner()
    repository.save(_asset(mine))
    other = AssetOwner(AccountId(uuid4()), mine.profile_id)
    assert isinstance(repository.find_by_hash(other, HASH), MissingMediaAsset)


def test_given_same_hash_in_the_same_profile_when_saved_twice_then_domain_duplicate_error() -> None:
    repository, owner = DjangoMediaAssetRepository(), _owner()
    repository.save(_asset(owner))
    with pytest.raises(DuplicateMediaAssetException):
        repository.save(_asset(owner))
    assert MediaAssetModel.objects.filter(account_id=owner.account_id).count() == 1


def test_given_duplicate_inside_an_outer_transaction_when_it_fails_then_the_transaction_survives() -> None:
    repository, owner = DjangoMediaAssetRepository(), _owner()
    with transaction.atomic():
        repository.save(_asset(owner))
        with pytest.raises(DuplicateMediaAssetException):
            repository.save(_asset(owner))
        assert MediaAssetModel.objects.filter(account_id=owner.account_id).count() == 1


def test_given_runtime_role_when_it_tries_ddl_then_postgres_refuses() -> None:
    with pytest.raises(ProgrammingError), transaction.atomic(), connection.cursor() as cursor:
        cursor.execute("CREATE TABLE media_core.sneaky (id int)")
