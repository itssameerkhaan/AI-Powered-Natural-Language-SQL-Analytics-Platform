from django.test import TestCase

# Create your tests here.

# This file is intentionally left blank as the focus is on testing the API endpoints using Postman or similar tools.

# You can add tests here in the future to automate testing of your views and models.

# For example, you could add tests for the ChatSession and QueryHistory models, or for the API endpoints that you have created in views.py.

# Here's a simple example of how you might test the ChatSession model:
from .models import ChatSession

class ChatSessionTestCase(TestCase):
    def setUp(self):
        self.chat_session = ChatSession.objects.create(
            user_id=1,
            session_id="test_session"
        )

    def test_chat_session_creation(self):
        self.assertEqual(self.chat_session.user_id, 1)
        self.assertEqual(self.chat_session.session_id, "test_session")