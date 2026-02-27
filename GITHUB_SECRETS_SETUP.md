# 🔐 GitHub Secrets Setup Guide for CI/CD

This guide explains how to set up GitHub Secrets for automated deployment of the CINQ backend.

---

## 📋 Required Secrets

You need to configure the following secrets in your GitHub repository:

### **For Development & Production:**
1. `AWS_ACCESS_KEY_ID` - Your AWS access key
2. `AWS_SECRET_ACCESS_KEY` - Your AWS secret key
3. `JWT_SECRET` - JWT secret for development
4. `JWT_REFRESH_SECRET` - JWT refresh secret for development
5. `JWT_SECRET_PROD` - JWT secret for production (different from dev)
6. `JWT_REFRESH_SECRET_PROD` - JWT refresh secret for production (different from dev)

---

## 🚀 How to Set Up GitHub Secrets

### **Step 1: Navigate to Repository Settings**

1. Go to your GitHub repository: `https://github.com/YOUR_USERNAME/Five-Backend-Lambda`
2. Click on **Settings** (top menu)
3. In the left sidebar, click **Secrets and variables** → **Actions**

### **Step 2: Add Each Secret**

For each secret listed above:

1. Click **New repository secret**
2. Enter the **Name** (exactly as shown above, case-sensitive)
3. Enter the **Value** (the actual secret value)
4. Click **Add secret**

---

## 🔑 How to Get AWS Credentials

### **Option 1: Create IAM User (Recommended)**

1. **Go to AWS IAM Console:**
   - Navigate to: https://console.aws.amazon.com/iam/
   - Click **Users** → **Create user**

2. **Create User:**
   - User name: `github-actions-cinq-backend`
   - Select: **Provide user access to the AWS Management Console** (optional)
   - Click **Next**

3. **Set Permissions:**
   - Select: **Attach policies directly**
   - Add these policies:
     - `AWSLambda_FullAccess`
     - `IAMFullAccess`
     - `AmazonS3FullAccess`
     - `AmazonDynamoDBFullAccess`
     - `AmazonAPIGatewayAdministrator`
     - `CloudWatchLogsFullAccess`
     - `CloudFormationFullAccess`
   - Click **Next** → **Create user**

4. **Create Access Key:**
   - Click on the newly created user
   - Go to **Security credentials** tab
   - Click **Create access key**
   - Select: **Application running outside AWS**
   - Click **Next** → **Create access key**
   - **IMPORTANT:** Copy both:
     - Access key ID
     - Secret access key
   - Store them securely (you won't see the secret again!)

### **Option 2: Use Existing Credentials**

If you already have AWS credentials configured locally:

```bash
# View your credentials (macOS/Linux)
cat ~/.aws/credentials

# You'll see something like:
# [default]
# aws_access_key_id = AKIA...
# aws_secret_access_key = wJalr...
```

⚠️ **Security Note:** Only use credentials with appropriate permissions for deployment.

---

## 🔐 How to Generate JWT Secrets

JWT secrets should be strong, random strings (minimum 32 characters).

### **Option 1: Using Node.js**

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Run this command **twice** to generate:
1. `JWT_SECRET` (for development)
2. `JWT_REFRESH_SECRET` (for development)

Run it **two more times** for production:
3. `JWT_SECRET_PROD`
4. `JWT_REFRESH_SECRET_PROD`

### **Option 2: Using OpenSSL**

```bash
openssl rand -hex 64
```

### **Option 3: Online Generator**

Visit: https://www.random.org/strings/
- Generate 64-character random strings
- Use alphanumeric characters

---

## 📝 Complete Setup Checklist

Use this checklist to ensure all secrets are configured:

### **AWS Credentials:**
- [ ] `AWS_ACCESS_KEY_ID` - Added to GitHub Secrets
- [ ] `AWS_SECRET_ACCESS_KEY` - Added to GitHub Secrets

### **Development JWT Secrets:**
- [ ] `JWT_SECRET` - Generated and added
- [ ] `JWT_REFRESH_SECRET` - Generated and added

### **Production JWT Secrets:**
- [ ] `JWT_SECRET_PROD` - Generated and added (different from dev)
- [ ] `JWT_REFRESH_SECRET_PROD` - Generated and added (different from dev)

---

## 🎯 Quick Setup Commands

Here's a quick script to generate all JWT secrets at once:

```bash
echo "=== Development Secrets ==="
echo "JWT_SECRET:"
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
echo ""
echo "JWT_REFRESH_SECRET:"
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
echo ""
echo "=== Production Secrets ==="
echo "JWT_SECRET_PROD:"
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
echo ""
echo "JWT_REFRESH_SECRET_PROD:"
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Copy each generated value and add it to GitHub Secrets.

---

## 🔍 Verify Your Setup

After adding all secrets:

1. Go to **Settings** → **Secrets and variables** → **Actions**
2. You should see **6 secrets** listed:
   - AWS_ACCESS_KEY_ID
   - AWS_SECRET_ACCESS_KEY
   - JWT_SECRET
   - JWT_REFRESH_SECRET
   - JWT_SECRET_PROD
   - JWT_REFRESH_SECRET_PROD

---

## 🚀 How the CI/CD Works

### **Workflow: `deploy.yml` (Main Branch)**

When you push to the `main` branch:

1. ✅ Code is checked out
2. ✅ Node.js 18 is set up
3. ✅ Dependencies are installed
4. ✅ Tests are run
5. ✅ **Deploys to DEV** (using dev JWT secrets)
6. ✅ **Deploys to PROD** (using prod JWT secrets, only if dev succeeds)

### **Workflow: `deploy-dev-only.yml` (Develop Branch)**

When you push to the `develop` branch:

1. ✅ Code is checked out
2. ✅ Node.js 18 is set up
3. ✅ Dependencies are installed
4. ✅ Tests are run
5. ✅ **Deploys to DEV only**

### **Manual Trigger**

You can also trigger deployments manually:

1. Go to **Actions** tab in GitHub
2. Select the workflow (Deploy to AWS or Deploy to Dev Only)
3. Click **Run workflow**
4. Select the branch
5. Click **Run workflow**

---

## 🔒 Security Best Practices

### **DO:**
- ✅ Use different JWT secrets for dev and prod
- ✅ Use strong, randomly generated secrets (64+ characters)
- ✅ Create a dedicated IAM user for GitHub Actions
- ✅ Use least-privilege IAM policies (only required permissions)
- ✅ Rotate secrets periodically
- ✅ Never commit secrets to the repository

### **DON'T:**
- ❌ Use the same JWT secrets for dev and prod
- ❌ Use weak or predictable secrets
- ❌ Share your AWS root account credentials
- ❌ Commit `.env` files with real secrets
- ❌ Share secrets in plain text (Slack, email, etc.)

---

## 🐛 Troubleshooting

### **Issue: Workflow fails with "Missing credentials"**
**Solution:** Verify `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` are set correctly in GitHub Secrets.

### **Issue: Workflow fails with "Cannot resolve variable at JWT_SECRET"**
**Solution:** Ensure all JWT secrets are added to GitHub Secrets (check spelling and case).

### **Issue: Deployment succeeds but functions don't work**
**Solution:** Verify JWT secrets are strong and match between GitHub Secrets and your local `.env` for testing.

### **Issue: Permission denied errors during deployment**
**Solution:** Check IAM user permissions. Ensure all required policies are attached.

---

## 📊 Monitoring Deployments

### **View Deployment Logs:**

1. Go to **Actions** tab in GitHub
2. Click on the latest workflow run
3. Expand the deployment steps to see logs

### **View AWS Logs:**

```bash
# View logs for a specific function
npx serverless logs -f register --stage dev --tail

# Or use AWS Console
# CloudWatch → Log Groups → /aws/lambda/cinq-backend-dev-register
```

---

## 🎉 You're All Set!

Once you've completed the setup:

1. Push code to `main` branch → Auto-deploys to **DEV** and **PROD**
2. Push code to `develop` branch → Auto-deploys to **DEV** only
3. Manual trigger → Deploy anytime from GitHub Actions UI

---

## 📞 Need Help?

If you encounter issues:
1. Check the GitHub Actions logs
2. Verify all secrets are set correctly
3. Ensure AWS credentials have proper permissions
4. Review the `DEPLOYMENT_GUIDE.md` for additional context

---

**Last Updated:** February 2, 2026
