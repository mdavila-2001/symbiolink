import json

from django.test import Client, RequestFactory

from media_assets.interfaces.api.problem_details import server_error_handler
from media_assets.interfaces.api.views import UploadImageView
from tests.fakes.media import FakeObjectStorage

PROBLEM = "application/problem+json"
ACCOUNT = "3f0b5d6e-0000-4000-8000-000000000001"


def test_given_the_url_conf_when_health_is_requested_then_it_is_routed() -> None:
    response = Client().get("/health")
    assert response.status_code == 200 and response.json() == {"status": "UP"}


def test_given_the_url_conf_when_upload_is_requested_with_get_then_405_from_the_routed_view() -> None:
    assert Client().get("/api/v1/media/upload").status_code == 405


def test_given_unknown_path_when_requested_then_404_is_a_problem_json() -> None:
    response = Client().get("/api/v1/media/nope")
    assert response.status_code == 404 and response["Content-Type"] == PROBLEM
    assert json.loads(response.content)["code"] == "ERR_NOT_FOUND_404"


def test_given_unexpected_error_when_handled_then_500_is_a_generic_problem_json() -> None:
    response = server_error_handler(RequestFactory().get("/boom"))
    body = json.loads(response.content)
    assert (response.status_code, body["code"], body["detail"]) == (
        500,
        "ERR_INTERNAL_500",
        "Unexpected error.",
    )


def test_given_unparseable_content_length_when_uploading_then_it_is_ignored_and_the_form_is_validated() -> None:
    view = UploadImageView.as_view(storage=FakeObjectStorage())
    request = RequestFactory().post(
        "/api/v1/media/upload", {}, headers={"X-Account-Id": ACCOUNT, "Content-Length": "abc"}
    )
    assert view(request).status_code == 422
