from django.shortcuts import render

from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework_simplejwt.tokens import RefreshToken

from rest_framework.permissions import IsAdminUser
from .auth import CustomTokenView

from .serializers import RegisterSerializer , UserSerializer, SubjectAreaSettingSerializer, SubjectAreaEntrySerializer


from .serializers import RegisterSerializer , UserSerializer, SubjectAreaSettingSerializer, SubjectAreaEntrySerializer
import random
from datetime import timedelta
from django.core.mail import send_mail
from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.response import Response
from .models import PasswordResetOTP
from .models import SubjectAreaEntry, SubjectAreaSetting
from rest_framework.permissions import IsAdminUser


from rest_framework.permissions import IsAdminUser
from .auth import CustomTokenView

from .serializers import RegisterSerializer , UserSerializer, SubjectAreaSettingSerializer, SubjectAreaEntrySerializer

from django.contrib.auth.models import User
from chat.models import QueryHistory, ChatSession, UsersActivity
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response

from django.contrib.auth.models import User
from chat.models import QueryHistory, ChatSession, UsersActivity
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response

OTP_EXPIRY_MINUTES = 10


def get_latest_active_otp(user):
    latest_otp = PasswordResetOTP.objects.filter(user=user).order_by("-created_at").first()

    if not latest_otp:
        return None, "No OTP request found. Please request a new OTP."

    if latest_otp.created_at < timezone.now() - timedelta(minutes=OTP_EXPIRY_MINUTES):
        return None, "OTP has expired. Please request a new OTP."

    return latest_otp, None




@api_view(['POST'])
def register_user(request):

    serializer = RegisterSerializer(data=request.data)

    if serializer.is_valid():

        serializer.save()

        return Response(
            {"message": "User registered successfully"},
            status=status.HTTP_201_CREATED
        )

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def logout_user(request):

    try:
        refresh_token = request.data["refresh"]

        token = RefreshToken(refresh_token)

        token.blacklist()

        return Response({"message": "Logout successful"}, status=status.HTTP_200_OK)

    except Exception as e:

        return Response({"error": "Invalid token"}, status=status.HTTP_400_BAD_REQUEST)
    
@api_view(['POST'])
def send_otp(request):

    email = (request.data.get("email") or "").strip()

    if not email:
        return Response({"error": "Email is required"}, status=status.HTTP_400_BAD_REQUEST)

    try:
        user = User.objects.get(email=email)
    except User.DoesNotExist:
        return Response({"error": "User not found"}, status=status.HTTP_404_NOT_FOUND)

    otp = str(random.randint(100000, 999999))

    PasswordResetOTP.objects.filter(user=user).delete()
    PasswordResetOTP.objects.create(user=user, otp=otp)

    send_mail(
        'Password Reset OTP',
        f'Your OTP for password reset is {otp}',
        'yourgmail@gmail.com',
        [email],
        fail_silently=False,
    )

    return Response({"message": "OTP sent to email"}, status=status.HTTP_200_OK)

@api_view(['POST'])
def verify_otp(request):

    email = (request.data.get("email") or "").strip()
    otp = str(request.data.get("otp") or "").strip()

    if not email or not otp:
        return Response({"error": "Email and OTP are required"}, status=status.HTTP_400_BAD_REQUEST)

    try:
        user = User.objects.get(email=email)
    except User.DoesNotExist:
        return Response({"error": "User not found"}, status=status.HTTP_404_NOT_FOUND)

    otp_obj, otp_error = get_latest_active_otp(user)
    if otp_error:
        return Response({"error": otp_error}, status=status.HTTP_400_BAD_REQUEST)

    if otp_obj.is_verified:
        return Response(
            {"error": "OTP already verified. Continue with password reset or request a new OTP."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if otp_obj.otp != otp:
        return Response({"error": "Incorrect OTP. Please enter the OTP sent to your email."}, status=status.HTTP_400_BAD_REQUEST)

    otp_obj.is_verified = True
    otp_obj.save(update_fields=["is_verified"])

    return Response({"message": "OTP verified"}, status=status.HTTP_200_OK)
    
    
@api_view(['POST'])
def reset_password(request):

    email = (request.data.get("email") or "").strip()
    new_password = request.data.get("new_password")

    if not email or not new_password:
        return Response({"error": "Email and new password are required"}, status=status.HTTP_400_BAD_REQUEST)

    try:
        user = User.objects.get(email=email)
    except User.DoesNotExist:
        return Response({"error": "User not found"}, status=status.HTTP_404_NOT_FOUND)

    otp_obj, otp_error = get_latest_active_otp(user)
    if otp_error:
        return Response({"error": otp_error}, status=status.HTTP_400_BAD_REQUEST)

    if not otp_obj.is_verified:
        return Response({"error": "OTP verification required"}, status=status.HTTP_400_BAD_REQUEST)

    user.set_password(new_password)
    user.save()

    PasswordResetOTP.objects.filter(user=user).delete()

    return Response({"message": "Password reset successful"}, status=status.HTTP_200_OK)


 # For Admin Dashboard - Get all users
@api_view(['GET'])
@permission_classes([IsAdminUser])
def get_all_users(request):

    users = User.objects.all()

    serializer = UserSerializer(users, many=True)

    return Response(serializer.data)


@api_view(['GET'])
@permission_classes([IsAdminUser])
def get_user(request, user_id):

    try:
        user = User.objects.get(id=user_id)
        serializer = UserSerializer(user)
        return Response(serializer.data)
    except User.DoesNotExist:
        return Response({"error": "User not found"})
    

@api_view(['PUT'])
@permission_classes([IsAdminUser])
def update_user(request, user_id):

    try:
        user = User.objects.get(id=user_id)
    except User.DoesNotExist:
        return Response({"error": "User not found"}, status=status.HTTP_404_NOT_FOUND)

    username = request.data.get('username')
    email = request.data.get('email')

    if username:
        user.username = username
    if email:
        user.email = email

    user.save()

    serializer = UserSerializer(user)
    return Response(serializer.data)


@api_view(['DELETE'])
@permission_classes([IsAdminUser])
def delete_user(request, user_id):

    try:
        user = User.objects.get(id=user_id)
        if user.is_superuser:
         return Response({"error": "Cannot delete admin"})
        user.delete()
        return Response({"message": "User deleted"})
    except User.DoesNotExist:
        return Response({"error": "User not found"})



@api_view(['POST'])
@permission_classes([IsAdminUser])
def admin_reset_password(request, user_id):

    new_password = request.data.get("password")

    try:
        user = User.objects.get(id=user_id)
        user.set_password(new_password)
        user.save()

        return Response({"message": "Password updated successfully"})
    except User.DoesNotExist:
        return Response({"error": "User not found"})


# @api_view(['GET'])
# @permission_classes([IsAuthenticated])
# def get_all_users(request):

#     if not request.user.is_staff:
#         return Response({"error": "Unauthorized"}, status=status.HTTP_403_FORBIDDEN)

#     users = User.objects.all().values("id", "username", "email", "is_staff")

#     return Response(users, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAdminUser])
def get_user_activity(request):
    """
    Admin dashboard ke liye:
    users_activity table se user questions ka success/failure audit return karta hai.
    """

    activities = UsersActivity.objects.all().order_by("-date")

    result = [
        {
            "user_id": activity.user_id,
            "username": activity.username,
            "email": activity.email,
            "question": activity.question,
            "explanation": activity.explanation,
            "result_status": activity.result_status,
            "date": activity.date.strftime("%Y-%m-%d %H:%M:%S"),
            "session_id": activity.session_id,
        }
        for activity in activities
    ]

    return Response(result)


@api_view(['GET', 'PUT'])
@permission_classes([IsAuthenticated])
def subject_area_setting(request):
    setting, _ = SubjectAreaSetting.objects.get_or_create(
        pk=1,
        defaults={
            "container_details": "",
            "preparation_order": "",
            "silo": "",
            "repacking": "",
        },
    )

    if request.method == 'GET':
        serializer = SubjectAreaSettingSerializer(setting)
        return Response(serializer.data)

    serializer = SubjectAreaSettingSerializer(setting, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


def ensure_subject_area_entries():
    defaults = [
        ("Container Details", "container_details"),
        ("Preparation Order", "preparation_order"),
        ("Silo", "silo"),
        ("Repacking", "repacking"),
    ]

    legacy_setting = SubjectAreaSetting.objects.filter(pk=1).first()

    for subject_area, legacy_field in defaults:
        entry, created = SubjectAreaEntry.objects.get_or_create(
            subject_area=subject_area,
            defaults={
                "description": getattr(legacy_setting, legacy_field, "") if legacy_setting else "",
                "kpi": "",
                "questions": "",
                "tables": "",
            },
        )

        # Backfill description once from legacy data when the new rows are empty.
        legacy_value = getattr(legacy_setting, legacy_field, "") if legacy_setting else ""
        if legacy_value and not entry.description:
            entry.description = legacy_value
            entry.save(update_fields=["description", "updated_at"])


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def list_subject_area_entries(request):
    ensure_subject_area_entries()
    entries = SubjectAreaEntry.objects.all().order_by('id')
    serializer = SubjectAreaEntrySerializer(entries, many=True)
    return Response(serializer.data)


@api_view(['GET', 'PATCH'])
@permission_classes([IsAuthenticated])
def subject_area_entry_detail(request, entry_id):
    ensure_subject_area_entries()

    try:
        entry = SubjectAreaEntry.objects.get(id=entry_id)
    except SubjectAreaEntry.DoesNotExist:
        return Response({"error": "Subject area entry not found"}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'GET':
        serializer = SubjectAreaEntrySerializer(entry)
        return Response(serializer.data)

    serializer = SubjectAreaEntrySerializer(entry, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)







