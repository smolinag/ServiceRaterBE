const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, PutCommand, GetCommand } = require("@aws-sdk/lib-dynamodb");
const { S3Client, PutObjectCommand } = require("@aws-sdk/client-s3");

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

const updateCompany = async (event) => {
  const client = new DynamoDBClient({});
  const dynamoDB = DynamoDBDocumentClient.from(client);

  let statusCode = 400;
  let updatedCompany = {};
  let data = JSON.parse(event.body);
  console.log("Received data:", data);

  if (data && data.id) {
    //Get Company to update
    let companyToUpdate = null;
    let params = {
      TableName: process.env.COMPANY_TABLE,
      Key: { id: data.id },
    };
    try {
      const result = await dynamoDB.send(new GetCommand(params));      
      if (!result.Item) {
        statusCode = 404;
        console.error(`Company with id ${data.id} not found`);
      } else {
        companyToUpdate = result.Item;
        console.log("Company to update:", companyToUpdate);
      }
    } catch (error) {
      console.error("Error fetching Company:", error);
      statusCode = 500;
    }

    if (companyToUpdate) {
      if (event["queryStringParameters"]) {
        const logoChanged = event["queryStringParameters"]["logoChanged"];
        if (logoChanged && logoChanged === "true" && data.fileContent && data.contentType) {
          //Upload file to S3 if provided
          if (data.fileContent && data.contentType) {
            fileName = `${data.id}/logo.${data.contentType}`;
            console.log("File name:", fileName);
            const uploadSuccess = await uploadFileToS3(fileName, data.fileContent, data.contentType);
            if (!uploadSuccess) {
              return {
                statusCode: 500,
                headers: {
                  "Access-Control-Allow-Origin": "*",
                  "Access-Control-Allow-Credentials": true,
                },
                body: JSON.stringify({ error: "Could not upload image" }),
              };
            }
          }
        }
      }
      companyToUpdate.theme = data.theme;
      companyToUpdate.updatedAt = new Date().toISOString();
      companyToUpdate.version = companyToUpdate.version ? companyToUpdate.version + 1 : 1;
      companyToUpdate.updatedFromDeviceId = data.updatedFromDeviceId;
      companyToUpdate.updatedFromDeviceAlias = data.updatedFromDeviceAlias || data.updatedFromDeviceId;
      const params = {
        TableName: process.env.COMPANY_TABLE,
        Item: companyToUpdate,
      };
      console.log("Update request params:", params);
      try {
        await dynamoDB.send(new PutCommand(params));
        statusCode = 200;
        updatedCompany = companyToUpdate;
        console.log("Updated Company:", updatedCompany);
      } catch (error) {
        console.error("Error updating Company:", error);
        statusCode = 500;
      }
    }
  }
  return {
    statusCode,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Credentials": true,
    },
    body: JSON.stringify(updatedCompany),
  };
};

module.exports = {
  handler: updateCompany,
};
