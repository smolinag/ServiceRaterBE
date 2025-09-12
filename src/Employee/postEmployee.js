const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, PutCommand } = require("@aws-sdk/lib-dynamodb");
const { S3Client, PutObjectCommand } = require("@aws-sdk/client-s3");
const { create } = require("domain");

const uploadFileToS3 = async (fileName, fileContent, fileType) => {
  try {
    console.log(`Uploading file: ${fileName} with type: ${fileType} to S3"`);
    const s3 = new S3Client();
    let contentType;
    switch (fileType) {
      case "jpeg":
      case "jpg":
        contentType = "image/jpeg";
        break;
      case "png":
        contentType = "image/png";
        break;
      case "gif":
        contentType = "image/gif";
        break;
      case "bmp":
        contentType = "image/bmp";
        break;
      case "webp":
        contentType = "image/webp";
        break;
      case "pdf":
        contentType = "application/pdf";
        break;
      default:
        contentType = "application/octet-stream"; // Default for unknown file types
    }

    const params = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: fileName,
      Body: Buffer.from(fileContent, "base64"),
      ContentType: contentType,
    };
    console.log("S3 upload parameters:", params);

    await s3.send(new PutObjectCommand(params));
    return true;
  } catch (err) {
    console.log(err);
    return false;
  }
};

const postEmployee = async (event) => {
  const client = new DynamoDBClient({});
  const dynamoDB = DynamoDBDocumentClient.from(client);

  let statusCode = 400;
  let newEmployee = {};
  let data = JSON.parse(event.body);
  console.log("Received data:", data);

  if (data && data.id && data.employeeName) {
    //Upload file to S3 if provided
    let fileName = "";
    if (data.fileContent && data.contentType) {
      fileName = `${data.id}/${data.employeeName}.${data.contentType}`;
      console.log("File name:", fileName);
      const uploadSuccess = await uploadFileToS3(fileName, data.fileContent, data.contentType);
      if (!uploadSuccess) {
        return {
          statusCode: 500,
          headers: {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Credentials": true,
          },
          body: JSON.stringify({ error: "Could not upload photo" }),
        };
      }
    }
    
    const dateStr = data.createdAt.split("-");
    const year = dateStr[0];
    const month = dateStr[1];
    const day = dateStr[2];
    newEmployee = {
      id: data.id,
      rangeId: data.employeeName + "-" + year + "-" + month + "-" + day + "-" + new Date().toLocaleString(),
      employeeName: data.employeeName,      
      createdAt: data.date,
      photoUrl: fileName,
      createdFromDeviceId: data.createdFromDeviceId,
      createdFromDeviceAlias: data.createdFromDeviceAlias || data.createdFromDeviceId,
    };
    const params = {
      TableName: process.env.EMPLOYEE_TABLE,
      Item: newEmployee,
    };
    try {
      await dynamoDB.send(new PutCommand(params));
      statusCode = 201;
    } catch (error) {
      console.error("Error saving employee:", error);
      statusCode = 500;
      newEmployee = { error: "Could not save employee" };
    }
  }
  return {
    statusCode,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Credentials": true,
    },
    body: JSON.stringify(newEmployee),
  };
};

module.exports = {
  handler: postEmployee,
};
