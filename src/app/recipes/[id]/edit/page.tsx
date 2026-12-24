import { RecipeFormPage } from "@/features/recipes/RecipeFormPage";

export default async function EditRecipePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <RecipeFormPage mode="edit" recipeId={id} />;
}
