import * as cdk from "aws-cdk-lib";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as s3n from "aws-cdk-lib/aws-s3-notifications";
import * as kms from "aws-cdk-lib/aws-kms";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as iam from "aws-cdk-lib/aws-iam";
import * as lambda from "aws-cdk-lib/aws-lambda";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import * as wafv2 from "aws-cdk-lib/aws-wafv2";
import * as guardduty from "aws-cdk-lib/aws-guardduty";
import * as path from "node:path";
import { Construct } from "constructs";

export type CareersStackProps = cdk.StackProps & {
  envName: string;
  siteOrigin?: string;
  retentionMonths?: number;
  /** Enable GuardDuty Malware Protection on uploads/tmp/ (default false). */
  enableMalwareProtection?: boolean;
};

/**
 * Careers infra — public/private S3, KMS, CloudFront OAC + WAF,
 * VAPID secret, S3→Lambda push sender, optional malware scan.
 */
export class CareersStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: CareersStackProps) {
    super(scope, id, props);

    const { envName } = props;
    const siteOrigin = props.siteOrigin ?? "https://www.exlathena.com";
    const retentionDays = Math.round((props.retentionMonths ?? 24) * 30.44);
    const enableMalware =
      props.enableMalwareProtection ??
      String(this.node.tryGetContext("enableMalwareProtection") ?? "") ===
        "true";

    const publicBucket = new s3.Bucket(this, "PublicJobs", {
      bucketName: `exl-careers-public-${envName}`,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      versioned: true,
      eventBridgeEnabled: true,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    const privateKey = new kms.Key(this, "PrivateDataKey", {
      enableKeyRotation: true,
      alias: `alias/exl-careers-private-${envName}`,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    const privateBucket = new s3.Bucket(this, "PrivateData", {
      bucketName: `exl-careers-private-${envName}`,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.KMS,
      encryptionKey: privateKey,
      enforceSSL: true,
      versioned: true,
      lifecycleRules: [
        {
          id: "ExpireTmpUploads24h",
          prefix: "uploads/tmp/",
          expiration: cdk.Duration.days(1),
        },
        {
          id: "RetainApplications",
          prefix: "applications/",
          expiration: cdk.Duration.days(retentionDays),
        },
      ],
      cors: [
        {
          allowedMethods: [
            s3.HttpMethods.PUT,
            s3.HttpMethods.POST,
            s3.HttpMethods.GET,
          ],
          allowedOrigins: [siteOrigin, "http://localhost:3000"],
          allowedHeaders: ["*"],
          maxAge: 300,
        },
      ],
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    // CloudFront-scoped WAF must live in us-east-1
    let webAclArn: string | undefined;
    if (cdk.Stack.of(this).region === "us-east-1") {
      const webAcl = new wafv2.CfnWebACL(this, "CareersWebAcl", {
        name: `exl-careers-${envName}`,
        scope: "CLOUDFRONT",
        defaultAction: { allow: {} },
        visibilityConfig: {
          cloudWatchMetricsEnabled: true,
          metricName: `exlCareers${envName}`,
          sampledRequestsEnabled: true,
        },
        rules: [
          {
            name: "AWSManagedCommon",
            priority: 1,
            overrideAction: { none: {} },
            statement: {
              managedRuleGroupStatement: {
                vendorName: "AWS",
                name: "AWSManagedRulesCommonRuleSet",
              },
            },
            visibilityConfig: {
              cloudWatchMetricsEnabled: true,
              metricName: "exlCareersCommon",
              sampledRequestsEnabled: true,
            },
          },
          {
            name: "AWSManagedKnownBadInputs",
            priority: 2,
            overrideAction: { none: {} },
            statement: {
              managedRuleGroupStatement: {
                vendorName: "AWS",
                name: "AWSManagedRulesKnownBadInputsRuleSet",
              },
            },
            visibilityConfig: {
              cloudWatchMetricsEnabled: true,
              metricName: "exlCareersBadInputs",
              sampledRequestsEnabled: true,
            },
          },
          {
            name: "RateLimitApiBurst",
            priority: 3,
            action: { block: {} },
            statement: {
              rateBasedStatement: {
                limit: 2000,
                aggregateKeyType: "IP",
              },
            },
            visibilityConfig: {
              cloudWatchMetricsEnabled: true,
              metricName: "exlCareersRate",
              sampledRequestsEnabled: true,
            },
          },
        ],
      });
      webAclArn = webAcl.attrArn;
    }

    const oac = new cloudfront.S3OriginAccessControl(this, "JobsOAC", {
      signing: cloudfront.Signing.SIGV4_ALWAYS,
    });

    const distribution = new cloudfront.Distribution(this, "JobsDistribution", {
      comment: `EXL Careers public jobs JSON (${envName})`,
      webAclId: webAclArn,
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(publicBucket, {
          originAccessControl: oac,
        }),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: new cloudfront.CachePolicy(this, "JobsCache60s", {
          defaultTtl: cdk.Duration.seconds(60),
          minTtl: cdk.Duration.seconds(0),
          maxTtl: cdk.Duration.seconds(60),
          enableAcceptEncodingGzip: true,
          enableAcceptEncodingBrotli: true,
        }),
      },
    });

    const vapidSecret = new secretsmanager.Secret(this, "VapidKeys", {
      secretName: `exl-careers/vapid/${envName}`,
      description:
        "Web Push VAPID keys — set JSON {publicKey,privateKey,subject}",
      secretObjectValue: {
        publicKey: cdk.SecretValue.unsafePlainText("REPLACE_ME"),
        privateKey: cdk.SecretValue.unsafePlainText("REPLACE_ME"),
        subject: cdk.SecretValue.unsafePlainText(
          "mailto:careers-noreply@example.com",
        ),
      },
    });

    const pushSender = new NodejsFunction(this, "PushSender", {
      functionName: `exl-careers-push-sender-${envName}`,
      entry: path.join(__dirname, "../lambda/push-sender/index.ts"),
      handler: "handler",
      runtime: lambda.Runtime.NODEJS_20_X,
      timeout: cdk.Duration.seconds(60),
      memorySize: 256,
      bundling: {
        minify: true,
        sourceMap: true,
        target: "node20",
        externalModules: [],
      },
      environment: {
        PUBLIC_BUCKET: publicBucket.bucketName,
        PRIVATE_BUCKET: privateBucket.bucketName,
        VAPID_SECRET_ARN: vapidSecret.secretArn,
        SITE_ORIGIN: siteOrigin,
      },
      description: "Sends Web Push when a new job JSON is published",
    });

    publicBucket.grantRead(pushSender);
    privateBucket.grantReadWrite(pushSender);
    privateKey.grantEncryptDecrypt(pushSender);
    vapidSecret.grantRead(pushSender);

    publicBucket.addEventNotification(
      s3.EventType.OBJECT_CREATED,
      new s3n.LambdaDestination(pushSender),
      { prefix: "jobs/", suffix: ".json" },
    );

    if (enableMalware) {
      const malwareRole = new iam.Role(this, "MalwareProtectionRole", {
        assumedBy: new iam.ServicePrincipal("malware-protection-plan.guardduty.amazonaws.com"),
        description: "GuardDuty Malware Protection for careers uploads/tmp",
      });
      privateBucket.grantRead(malwareRole);
      privateBucket.grantPut(malwareRole); // tagging
      privateKey.grantEncryptDecrypt(malwareRole);
      malwareRole.addToPolicy(
        new iam.PolicyStatement({
          actions: [
            "events:PutRule",
            "events:DeleteRule",
            "events:PutTargets",
            "events:RemoveTargets",
          ],
          resources: ["*"],
        }),
      );

      new guardduty.CfnMalwareProtectionPlan(this, "UploadMalwarePlan", {
        role: malwareRole.roleArn,
        protectedResource: {
          s3Bucket: {
            bucketName: privateBucket.bucketName,
            objectPrefixes: ["uploads/tmp/"],
          },
        },
        actions: {
          tagging: { status: "ENABLED" },
        },
      });
    }

    // App runtime role — replace AccountRootPrincipal with compute principal at deploy
    const appRole = new iam.Role(this, "CareersAppRole", {
      assumedBy: new iam.AccountRootPrincipal(),
      description:
        "Least-privilege careers API role (S3/KMS/SES/Secrets only; swap principal in deploy)",
    });
    publicBucket.grantReadWrite(appRole);
    privateBucket.grantReadWrite(appRole);
    privateKey.grantEncryptDecrypt(appRole);
    vapidSecret.grantRead(appRole);
    appRole.addToPolicy(
      new iam.PolicyStatement({
        actions: ["ses:SendEmail", "ses:SendRawEmail"],
        resources: ["*"],
      }),
    );

    new cdk.CfnOutput(this, "PublicBucketName", {
      value: publicBucket.bucketName,
    });
    new cdk.CfnOutput(this, "PrivateBucketName", {
      value: privateBucket.bucketName,
    });
    new cdk.CfnOutput(this, "JobsDistributionDomain", {
      value: distribution.distributionDomainName,
    });
    new cdk.CfnOutput(this, "JobsDistributionId", {
      value: distribution.distributionId,
    });
    new cdk.CfnOutput(this, "CareersAppRoleArn", {
      value: appRole.roleArn,
    });
    new cdk.CfnOutput(this, "VapidSecretArn", {
      value: vapidSecret.secretArn,
    });
    new cdk.CfnOutput(this, "PushSenderFunctionName", {
      value: pushSender.functionName,
    });
    if (webAclArn) {
      new cdk.CfnOutput(this, "WebAclArn", { value: webAclArn });
    }
  }
}
