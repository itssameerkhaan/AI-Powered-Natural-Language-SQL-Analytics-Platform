from django.urls import path

from .auth import CustomTokenView
from .views import admin_reset_password, list_subject_area_entries, logout_user, register_user,send_otp, subject_area_entry_detail, verify_otp, reset_password , get_all_users, get_user, update_user, delete_user, get_user_activity, subject_area_setting
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

urlpatterns = [

    path('register/', register_user),

    path('login/', CustomTokenView.as_view()),

    path('refresh/', TokenRefreshView.as_view()),

    path("logout/", logout_user),

    path('forgot-password/', send_otp),

    path('verify-otp/', verify_otp),

    path('reset-password/', reset_password),

    path('admin/users/', get_all_users),

    path('admin/users/<int:user_id>/', get_user),

    path('admin/users/update/<int:user_id>/', update_user),

    path('admin/users/delete/<int:user_id>/', delete_user),

    path('admin/users/reset-password/<int:user_id>/', admin_reset_password),

    path('admin/user-activity/', get_user_activity),

    path('admin/subject-area/', subject_area_setting),
    path('admin/subject-area/entries/', list_subject_area_entries),
    path('admin/subject-area/entries/<int:entry_id>/', subject_area_entry_detail),

]
