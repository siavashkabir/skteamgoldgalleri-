import { createClient } from "@supabase/supabase-js";

function requiredEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const supabase = createClient(
  requiredEnv("NEXT_PUBLIC_SUPABASE_URL"),
  requiredEnv("SUPABASE_SERVICE_ROLE_KEY"),
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  },
);

async function ensureBucket(name, isPublic) {
  const productMedia = name === "products";
  const fileSizeLimit = productMedia ? "50MB" : "5MB";
  const allowedMimeTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/avif",
    ...(productMedia ? ["video/mp4", "video/webm", "video/quicktime"] : []),
  ];
  const { data: bucket, error } = await supabase.storage.getBucket(name);
  if (bucket) {
    if (bucket.public !== isPublic) {
      throw new Error(
        `The ${name} bucket must be ${isPublic ? "public" : "private"}.`,
      );
    }
    const { error: updateError } = await supabase.storage.updateBucket(name, {
      public: isPublic,
      fileSizeLimit,
      allowedMimeTypes,
    });
    if (updateError) throw updateError;
    console.log(`Updated and verified ${isPublic ? "public" : "private"} ${name} bucket.`);
    return;
  }
  if (!error?.message.toLowerCase().includes("not found")) {
    throw error ?? new Error(`Could not verify the ${name} bucket.`);
  }

  const { error: createError } = await supabase.storage.createBucket(name, {
    public: isPublic,
    fileSizeLimit,
    allowedMimeTypes,
  });
  if (createError) {
    throw createError;
  }
  console.log(`Created ${isPublic ? "public" : "private"} ${name} bucket.`);
}

await ensureBucket("products", true);
await ensureBucket("custom-orders", false);

const { data: licenseBucket, error: licenseBucketError } =
  await supabase.storage.getBucket("licenses");
if (licenseBucket) {
  if (licenseBucket.public) {
    throw new Error("The licenses bucket must be private.");
  }
} else if (licenseBucketError?.message.toLowerCase().includes("not found")) {
  const { error } = await supabase.storage.createBucket("licenses", {
    public: false,
    fileSizeLimit: "5MB",
    allowedMimeTypes: [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/webp",
    ],
  });
  if (error) throw error;
} else {
  throw licenseBucketError ?? new Error("Could not verify the licenses bucket.");
}
