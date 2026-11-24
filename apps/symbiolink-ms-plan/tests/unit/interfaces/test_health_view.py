import json
from http import HTTPStatus

from django.test import Client


def test_given_client_when_get_health_then_200_up_without_a_database() -> None:
    response = Client().get("/health")

    assert response.status_code == HTTPStatus.OK
    assert json.loads(response.content) == {"status": "UP", "service": "ms-plan"}
